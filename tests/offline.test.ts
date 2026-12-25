import { battle_preview } from '../src/domain/player-detail'
import { it, expect } from 'vitest'
import { gzipSync } from 'node:zlib'
import { normalize, query, settlement, local_time, timestamp } from '../src/domain/battle'
import { read_marks, read_files, read_detail, lines, classify } from '../src/data/import'

const row = {
  accountId: '100',
  arenaUniqueID: '9007199254740993',
  battleTime: '2026-11-30T16:00:00Z',
  result: 'draw',
  win: false,
  damageDealt: 0,
}
function entry(path: string, content: unknown) {
  return {
    path,
    file: new File([typeof content === 'string' ? content : JSON.stringify(content)], path.split('/').pop()!),
  }
}
const month = 'battles/2026-12.jsonl'
const ignore = () => {}
it('玩家原始片段按账号和实体编号关联，保留复活记录、空值和未知字段', async () => {
  const raw = entry('raw/' + row.arenaUniqueID + '.json', {
    players: { 100: { name: '本人' }, 200: { name: '对方' } },
    avatars: { 100: { rank: 9 }, 200: { rank: 4 } },
    vehicles: {
      7: [{ accountDBID: 100 }],
      8: [
        { accountDBID: 200, hits: 0 },
        { accountDBID: 200, unknown: [null, false] },
      ],
      81: { accountDBID: 100 },
    },
    personal: {
      avatar: { accountDBID: 100, credits: 999 },
      53921: { details: { '8_0': { damageDealt: 12 }, '81_0': { damageDealt: 99 } } },
    },
  })
  const dataset = (await read_files([entry(month, row), raw], ignore)).accounts.get('CN/100')!
  const detail = await read_detail(dataset, row.arenaUniqueID)
  const source = (id: string) => JSON.parse(detail.players.find((p) => p.id === id)!.source_json)
  expect(source('200')).toEqual({
    players: { 200: { name: '对方' } },
    avatars: { 200: { rank: 4 } },
    vehicles: {
      8: [
        { accountDBID: 200, hits: 0 },
        { accountDBID: 200, unknown: [null, false] },
      ],
    },
    personal: { 53921: { details: { '8_0': { damageDealt: 12 } } } },
  })
  expect(source('100').personal.avatar.credits).toBe(999)
  expect(Object.keys(source('100').vehicles)).toEqual(['7', '81'])
})
it('评级按采样时间排列，筛选不重算涨跌，历史缺失与真实零值分开', () => {
  const sample = {
    ...row,
    globalRating: 6150,
    wtr: 6900,
    globalRatingDelta: -1,
    wtrDelta: 0,
    ratingScope: 'single',
    ratingCapturedAt: '2026-12-01T16:00:00.123456Z',
  }
  const first = normalize(sample)
  const batch = normalize({
    ...sample,
    ratingScope: 'batch',
    wtr: 6930,
    ratingCapturedAt: '2026-12-02T16:00:00Z',
  })
  const last = normalize({ ...sample, wtr: 6932, wtrDelta: 2, ratingCapturedAt: '2026-12-03T16:00:00Z' })
  const rows = [last, batch, { ...batch, id: '101' }, first, normalize(row)]
  const report = query(rows, { sort: 'net' })
  expect(report.ratings.map((s) => [s.wtr, s.wtr_delta])).toEqual([
    [6900, 0],
    [6930, null],
    [6932, 2],
  ])
  expect(report.ratings[0].pr_delta).toBe(-1)
  expect(query([last, first], {}).ratings[1].wtr_delta).toBe(2)
  expect(normalize({ ...sample, wtr: -1 }).wtr_delta).toBeNull()
  expect(normalize({ ...sample, ratingScope: 'historical' }).pr).toBeNull()
})
it('不将 ID 转为浮点数，拒绝已失真数字', () => {
  expect(normalize(row).id).toBe(row.arenaUniqueID)
  expect(() => normalize({ ...row, arenaUniqueID: Number(row.arenaUniqueID) })).toThrow()
  expect(() => normalize({ ...row, result: undefined })).toThrow()
})
it('跨月时统一北京时间', () => {
  const ms = Date.parse(row.battleTime)
  for (const t of [ms, ms / 1000, row.battleTime])
    expect(local_time(timestamp(t))).toBe('2026-12-01 00:00:00')
  expect(local_time(ms - 1).slice(0, 10)).toBe('2026-11-30')
  expect(() => timestamp('not-a-date')).toThrow()
})
it('组合筛选后重新计算胜率和有效样本', () => {
  const rows = [
    normalize(row),
    normalize({
      ...row,
      arenaUniqueID: '2',
      damageDealt: 1200,
      result: 'win',
      bonusType: 1,
      typeCompDescr: 101,
      netCredits: -10,
    }),
    normalize({ ...row, arenaUniqueID: '3', damageDealt: null, result: 'loss' }),
  ]
  const all = query(rows, {}).stats
  expect(all).toMatchObject({
    count: 3,
    rate: 1 / 3,
    draws: 1,
    losses: 1,
    damage: { n: 2, value: 600 },
    net: { n: 1, value: -10 },
  })
  expect(query(rows, { start: '2026-12-01', mode: '1', vehicle: '101', result: 'win' }).stats.rate).toBe(1)
  expect(query(rows, { end: '2026-11-30' }).stats.rate).toBeNull()
})
it('隔离账号并保留重复冲突和坏行位置', async () => {
  const { accounts, info } = await read_files(
    [
      entry('100/' + month, row),
      entry('200/' + month, { ...row, accountId: '200' }),
      entry('100/battles_2026-12.jsonl', JSON.stringify({ ...row, result: 'win' }) + '\n{'),
    ],
    ignore,
  )
  expect(accounts.size).toBe(2)
  expect(accounts.get('CN/100')!.battles.get(row.arenaUniqueID)?.result).toBe('draw')
  expect(info).toMatchObject({ duplicates: 1, bad: 2 })
  expect(info.errors[1]).toContain('第 2 行')
})
it('仅点击详情时读取 raw，聚合重生，忽略混合 personal 键', async () => {
  const raw = entry('raw/' + row.arenaUniqueID + '.json', {
    personal: { credits: 50 },
    vehicles: {
      1001: [
        { accountDBID: 100, damageDealt: 1 },
        { accountDBID: 100, damageDealt: 4 },
      ],
    },
    players: { 100: { name: '甲', team: 1 } },
  })
  let reads = 0
  const stream = raw.file.stream.bind(raw.file)
  raw.file.stream = () => {
    reads++
    return stream()
  }
  const data = (await read_files([entry(month, row), raw], ignore)).accounts.get('CN/100')!
  expect(reads).toBe(0)
  expect((await read_detail(data, row.arenaUniqueID)).players).toMatchObject([
    { name: '甲', damage: 5, team: '1' },
  ])
  expect(reads).toBe(1)
  expect(() => settlement({})).toThrow()
})
it('跳过非战绩文件，空输入有错误提示', async () => {
  for (const name of ['pending_upload.jsonl', 'config.json', 'AGENTS.md'])
    expect(classify(name)).toBeUndefined()
  await expect(read_files([entry(month, '')], ignore)).rejects.toThrow('没有可用战绩')
})
it('gzip 和已解压数据一致，限制解压后大小', async () => {
  const content = '中'.repeat(50000) + '\r\n尾行'
  const gzip = new Blob([new Uint8Array(gzipSync(content))])
  for (const file of [gzip, new Blob([content])]) {
    const result = []
    for await (const line of lines(file)) result.push(line.trim())
    expect(result).toEqual(['中'.repeat(50000), '尾行'])
  }
  await expect(lines(gzip, 1024).next()).rejects.toThrow('解压超限')
})
it('原始结算的超长数字 ID 从原始文本精确读取', async () => {
  const raw = entry(
    'raw/' + row.arenaUniqueID + '.json',
    '{"arenaUniqueID":9007199254740993,"vehicles":{"10":[{"accountDBID":100,"health":10,"damageAssistedRadio":55}]},"players":{"100":{"team":1}}}',
  )
  const data = (await read_files([entry(month, row), raw], ignore)).accounts.get('CN/100')!
  expect((await read_detail(data, row.arenaUniqueID)).players[0]).toMatchObject({ assist: 55, alive: true })
})
it('标伤按总量加权，零标伤保留支出，缺失数据不摊入分母', () => {
  const rows = [
    normalize({
      ...row,
      damageDealt: 100,
      damageAssisted: 100,
      credits: 300,
      creditsExpense: 100,
      netCredits: 200,
    }),
    normalize({ ...row, damageDealt: 800, damageAssisted: 0, credits: 700, netCredits: 100 }),
    normalize({ ...row, damageDealt: 0, damageAssisted: 0, netCredits: -50 }),
    normalize({ ...row, netCredits: 999 }),
  ]
  const r = query(rows, { sort: 'net_rate' })
  expect(r.stats.economy.gross.rate).toBe(1)
  expect(r.stats.economy.profit).toMatchObject({ sum: 1249, rate: 0.25, paired: 3, points: 1000 })
  expect(r.rows.map((x) => x.net_rate)).toEqual([1, 0.125, null, null])
})
it('收益可为负数，缺失值始终排最后，标记插件差异', () => {
  const rows = [
    normalize(row),
    normalize({ ...row, netCredits: -20, credits: 1, creditsExpense: 11 }),
    normalize({ ...row, netCredits: 10 }),
  ]
  expect(query(rows, { sort: 'loss' }).rows.map((x) => x.net)).toEqual([-20, 10, null])
  expect(query(rows, { sort: 'net' }).rows.map((x) => x.net)).toEqual([10, -20, null])
  expect(query(rows, {}).stats.economy.discrepancies).toBe(1)
})
it('盈利、亏损、持平和净额差异可独立筛选', () => {
  const rows = [
    normalize(row),
    normalize({ ...row, netCredits: 0 }),
    normalize({ ...row, netCredits: -20, credits: 1, creditsExpense: 11 }),
    normalize({ ...row, netCredits: 10 }),
  ]
  for (const [income, value] of Object.entries({ profit: 10, loss: -20, zero: 0, mismatch: -20 })) {
    expect(query(rows, { income }).rows.map((x) => x.net)).toEqual([value])
  }
})
import { classify_vehicle, current_wtr, mode_name } from '../src/domain/catalog'
it('车型表补全等级和中英检索，优先使用档案并保留未知车辆', () => {
  const rows = ['53921', '45057', '9999999'].map((typeCompDescr) => normalize({ ...row, typeCompDescr }))
  for (const term of ['多诺', 'donnola', '５３９２１'])
    expect(query(rows, { tier: '9', vehicle_q: term }).stats.count).toBe(1)
  expect(query(rows, { tier: '8', vehicle_q: 'su 130pm' }).stats.count).toBe(1)
  expect(query(rows, { tier: 'unknown' }).stats.count).toBe(1)
  const meta = new Map([['53921', classify_vehicle('53921', { level: 11, shortUserName: '测试简称' })]])
  expect(query(rows, { tier: '11', vehicle_q: '简称' }, meta).stats.count).toBe(1)
})
it('整场原文保留原始换行和长编号，账号不匹配时不提供下载', async () => {
  const raw = '{"arenaUniqueID":9007199254740993,"common":{"duration":90},"accountId":"100"}\r\n'
  const read = async (text: string) => {
    const name = row.arenaUniqueID + '.json.gz'
    const file = new File([new Uint8Array(gzipSync(text))], name)
    const data = (await read_files([entry(month, row), { path: 'raw/' + name, file }], ignore)).accounts.get(
      'CN/100',
    )!
    return read_detail(data, row.arenaUniqueID)
  }
  expect((await read(raw)).raw_text).toBe(raw)
  expect((await read(raw.replace('"100"', '"200"'))).raw_text).toBeUndefined()
})
it('车辆标伤只计入伤害与协助都完整的记录，三项均值可分别排序', () => {
  const rows = [
    normalize({ ...row, typeCompDescr: 1, damageDealt: 100, damageAssisted: 20 }),
    normalize({ ...row, typeCompDescr: 1, damageDealt: 400 }),
    normalize({ ...row, typeCompDescr: 2, damageDealt: 80, damageAssisted: 200 }),
  ]
  const vehicle = query(rows, { order: 'damage' }).vehicles[0]
  expect(vehicle).toMatchObject({
    id: '1',
    damage: { n: 2, value: 250 },
    assist: { n: 1, value: 20 },
    points: { n: 1, value: 120 },
  })
  for (const order of ['assist', 'points']) expect(query(rows, { order }).vehicles[0].id).toBe('2')
})
it('区分金币车、特种车和银币车，角色与类型可以同时筛选', () => {
  const metadata = { isPremium: true, roleLabel: 'role_HT_assault' }
  expect(classify_vehicle('15617', metadata).kind).toBe('special')
  expect(classify_vehicle('45057', metadata).kind).toBe('premium')
  expect(classify_vehicle('1', { isPremium: false }).kind).toBe('standard')
  expect(classify_vehicle('99999999', metadata).kind).toBe('unknown')
  const meta = new Map([['10', classify_vehicle('10', { ...metadata, isSpecial: true })]])
  expect(
    query([normalize({ ...row, typeCompDescr: 10 })], { role: 'role_HT_assault', kind: 'special' }, meta)
      .stats.count,
  ).toBe(1)
  expect(
    query([normalize({ ...row, typeCompDescr: 10 })], { role: 'role_HT_assault', kind: 'premium' }, meta)
      .stats.count,
  ).toBe(0)
})
it('区分评级，拒绝将 PR、历史或最高 WTR 当成当前评级', () => {
  expect(
    current_wtr({
      globalRating: 8000,
      wtrInfo: { IAchievements20Controller: { getWtrPrevPoints: 5555, getMaxWtrPoints: 9999 } },
    }),
  ).toBeNull()
  expect(current_wtr({ wtr: 6001 })).toBe(6001)
  expect(mode_name('43')).toBe('天梯战 #43')
  expect(mode_name('999')).toBe('未知模式 #999')
})
import { map_key, map_name } from '../src/domain/map-names'
it('合并相同地图玩法，保留原始 ID 和未知地图', () => {
  const rows = [3, 65539, 1310723, 303, 2013, 2014, 99999, null].map((arenaTypeID) =>
    normalize({ ...row, arenaTypeID }),
  )
  expect(map_name(map_key('65539'))).toBe('锡默尔斯多夫')
  expect(map_name(map_key('303'))).toBe('普罗霍洛夫卡(冬季)')
  expect(map_name(map_key('99999'))).toBe('未知地图 #99999')
  expect(query(rows, {}).maps[0]).toMatchObject({ id: '3', count: 3 })
  expect(query(rows, { map: '3' }).rows.map((b) => b.arena_type_id)).toEqual(['3', '65539', '1310723'])
  expect(query(rows, { map: 'unknown' }).stats.count).toBe(1)
})
it('地图统计与模式、车辆、胜率和经济指标联动', () => {
  const rows = [
    normalize({ ...row, arenaTypeID: 3, netCredits: 5, bonusType: 1, typeCompDescr: 101 }),
    normalize({ ...row, arenaTypeID: 5, result: 'win', netCredits: 123, bonusType: 43 }),
  ]
  expect(query(rows, { map_order: 'rate' }).maps[0].id).toBe('5')
  expect(query(rows, { map_order: 'mean' }).maps[0].economy.profit.mean).toBe(123)
  expect(query(rows, { vehicle: '101', mode: '1', map: '3' }).stats.count).toBe(1)
  expect(query(rows, { map: '3', mode: '43' }).stats.count).toBe(0)
})
it('两份插件档案均可提供 WTR，精简快照优先', async () => {
  const full = entry('dossier_full.json', { accountId: '100', payload: { wtr: 6001 } })
  const latest = entry('dossier_latest.json', {
    accountId: '100',
    payload: { wtr: 6002, globalRating: 9400 },
  })
  const account = (await read_files([latest, full], ignore)).accounts.get('CN/100')!
  expect(account.latest_wtr).toBe(6002)
  expect(account.full_wtr).toBe(6001)
  expect(account.career.rating).toBe(9400)
})

it('标记仅使用本人同车近期结算，跨越目标才给出区间', async () => {
  const samples = [[64, 1800], [66, 1850], [85, 2200], [94, 3000], [96, 2900], [84, 2100]]
  const rows = samples.map((_, i) => ({
    ...row, battleTime: Date.UTC(2026, 11, 6-i), arenaUniqueID: String(i + 1), typeCompDescr: 17, bonusType: 1,
  }))
  const files = samples.map(([damageRating, movingAvgDamage], i) =>
    entry('raw/' + (i + 1) + '.json', {
      arenaUniqueID: i + 1,
      personal: { 17: { accountDBID: i === 5 ? 200 : 100, typeCompDescr: 17, damageRating, movingAvgDamage } },
    }))
  const data = await read_files([entry(month, rows.map(r => JSON.stringify(r)).join('\n')), ...files], ignore)
  expect((await read_marks(data.accounts.get('CN/100')!))['17']).toEqual({
    count: 5, latest: expect.objectContaining({ rating: 64, damage: 1800 }), ranges: ['1800 – 1850', '样本不足', '样本冲突'],
  })
})

it('按伤害排序不改变近期时间窗口', () => {
  const battles = Array.from({ length: 21 }, (_, i) => normalize({
    ...row, battleTime: Date.UTC(2026, 10, i+1), damageDealt: i === 0 ? 999 : 10,
  }))
  const periods = query(battles, { sort: 'damage' }).periods
  expect(periods.map(p => p.count)).toEqual([20, 1, 7, 21])
  expect(periods[0].damage.value).toBe(10)
})

it('战斗预览区分中文、嵌套 Unicode、控制字符及超长 ID', () => {
  const text = String.raw`{"id":23711335123331262,"name":"\u5766\u514b","nested":"\\u4e2d\\u6587\\ud83d\\ude80","freeXPReplay":"\u0005\u0000�","notes":"a\nb\tc"}`
  const view = battle_preview(text, true)
  expect(view.json).toContain('23711335123331262')
  expect(view.hidden).toBe(1)
  expect(JSON.parse(view.json)).toMatchObject({
    name: '坦克', nested: '中文🚀', freeXPReplay: '［不可读数据，3 个字符，含替换字符］', notes: 'a\nb\tc',
  })
  expect(JSON.parse(battle_preview(text, false).json).freeXPReplay).toBe('\u0005\u0000�')
})
