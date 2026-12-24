import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

// 每次创建独立的临时目录，绝不读取或覆盖玩家导出。
const root = await mkdtemp(join(tmpdir(), 'wot-web-'))
async function save(folder, name, content) {
  const dir = join(root, folder)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, name), content, { flag: 'wx' })
}
const jsonl = (rows) => rows.map((row) => JSON.stringify(row)).join('\n') + '\n'
const account_id = '900001'
const envelope = {
  schemaVersion: '1.0',
  region: 'CN',
  accountId: account_id,
  playerName: '测试车长',
  capturedAt: '2026-12-02T00:00:00Z',
  gameVersion: 'test',
  pluginVersion: 'test',
  uniqueId: '1',
}
const sample = 'small/' + account_id
await save(
  sample,
  'dossier_latest.json',
  JSON.stringify({
    ...envelope,
    eventType: 'dossier_snapshot',
    payload: { totalBattles: 100, wins: 55 },
  }),
)
await save(
  sample,
  'dossier_full.json',
  JSON.stringify({
    ...envelope,
    eventType: 'dossier_full',
    payload: { vehiclesMeta: { 101: { userName: '测试一号', level: 8, isInInventory: true } } },
  }),
)

function battle(i, battle_time) {
  return {
    schemaVersion: 1,
    accountId: account_id,
    region: 'CN',
    source: 'replay',
    arenaUniqueID: String(9007199254740992n + BigInt(i)),
    battleTime: battle_time,
    result: ['win', 'draw', 'loss'][i % 3],
    win: i % 3 === 0,
    typeCompDescr: i % 3 === 2 ? 202 : 101,
    bonusType: i % 3 === 2 ? 7 : 1,
    arenaTypeID: 99999,
    damageDealt: [1200, 0, null][i % 3],
    credits: 10000,
    creditsExpense: 8000,
    netCredits: 2000,
  }
}
const midnight = Date.parse('2026-12-01T00:00:00+08:00')
const win = battle(0, (midnight - 60000) / 1000)
const draw = battle(1, midnight)
const loss = battle(2, '2026-12-01T01:00:00+08:00')
delete loss.netCredits
delete loss.creditsExpense
await save(sample, 'battles_2026-11.jsonl', jsonl([win]))
await save(sample + '/battles', '2026-12.jsonl', jsonl([draw, loss, draw]) + '{broken}\n')
await save('other/900002/battles', '2026-11.jsonl', jsonl([{ ...win, accountId: '900002' }]))
await save('gzip', '2026-12.jsonl.gz', gzipSync(jsonl([draw, loss])))

const players = {},
  vehicles = {}
for (let i = 0; i < 30; i++) {
  const account_db_id = String(900001 + i)
  const team = i < 15 ? 1 : 2
  players[account_db_id] = { name: '测试玩家' + i, team }
  vehicles[700 - i] = [{ accountDBID: account_db_id, team, typeCompDescr: 101, damageDealt: 1200 + i }]
}
await save(
  sample + '/raw',
  win.arenaUniqueID + '.json',
  JSON.stringify({
    common: { winnerTeam: 1 },
    players,
    vehicles,
    avatars: {},
    personal: { 101: { accountDBID: account_id, damageDealt: 1200 }, credits: 10000 },
  }),
)

// 留出月份空档，按北京时间月初生成，最后一个月多三场。
let next = 0
for (let m = 0; m < 18; m++) {
  const date = new Date(Date.UTC(2025, 2 + m + (m >= 9 ? 4 : 0), 1))
  const month = date.toISOString().slice(0, 7)
  const start = date.getTime() - 8 * 3600000
  const rows = Array.from({ length: m === 17 ? 130 : 127 }, (_, j) => battle(next++, start + j * 600000))
  await save('large/' + account_id + '/battles', month + '.jsonl', jsonl(rows))
}
console.log(root)
