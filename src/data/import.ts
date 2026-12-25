import { classify_vehicle, current_wtr, type VehicleInfo } from '../domain/catalog'
import { player_sources } from '../domain/player-detail'
import { normalize, numeric, valid_id, settlement, type Battle } from '../domain/battle'
export type Entry = { path: string; file: File }
export function classify(path: string) {
  const name = path.split('/').pop()!
  if (/^(battles_)?\d{4}-(0[1-9]|1[0-2])\.jsonl(\.gz)?$/.test(name)) return 'month'
  if (/^dossier_(latest|full)\.json(\.gz)?$/.test(name)) return name.includes('full') ? 'full' : 'latest'
  if (/^\d+\.json(\.gz)?$/.test(name)) return 'raw'
}
export async function* lines(
  file: Blob,
  limit = 64 * 1024 * 1024,
  line_limit = limit,
  keep_newlines = false,
) {
  if (file.size > limit) throw Error('文件超限')
  const [a, b] = new Uint8Array(await file.slice(0, 2).arrayBuffer())
  const bytes =
    a === 31 && b === 139 ? file.stream().pipeThrough(new DecompressionStream('gzip')) : file.stream()
  const reader = bytes.getReader(),
    decoder = new TextDecoder('utf-8', { fatal: true })
  let pending = '',
    size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) throw Error('解压超限')
      const parts = (pending + decoder.decode(value, { stream: true })).split('\n')
      pending = parts.pop()!
      if (pending.length > line_limit) throw Error('单行长度超限')
      for (const part of parts) yield keep_newlines ? part + '\n' : part
    }
    pending += decoder.decode()
    if (pending) yield pending
  } finally {
    await reader.cancel()
  }
}
// 使用原始数字文本读取长 ID。缺少 reviver 上下文的浏览器继续拒绝失真的 ID。
function parse(text: string) {
  return JSON.parse(text, (key: string, value: unknown, context?: { source?: string }) => {
    if (
      typeof value === 'number' &&
      ['accountId', 'arenaUniqueID', 'accountDBID'].includes(key) &&
      context?.source &&
      /^\d+$/.test(context.source)
    )
      return context.source
    return value
  })
}
async function json_text(file: File) {
  const chunks = []
  const limit = 32 * 1024 * 1024
  for await (const part of lines(file, limit, limit, true)) chunks.push(part)
  return chunks.join('')
}
function career(p: any) {
  return {
    count: numeric(p.totalBattles),
    wins: numeric(p.wins),
    rating: numeric(p.globalRating),
    damage: numeric(p.damageDealt),
  }
}
function account() {
  return {
    battles: new Map<string, Battle>(),
    raw: new Map<string, File>(),
    meta: new Map<string, VehicleInfo>(),
    latest_wtr: null as number | null,
    full_wtr: null as number | null,
    names: new Map<string, string>(),
    career: career({}),
    name: '',
  }
}
export type Dataset = ReturnType<typeof account>
export async function read_files(entries: Entry[], progress: (n: number) => void) {
  const accounts = new Map<string, Dataset>(),
    folders = new Map<string, Set<string>>()
  const errors: string[] = []
  let bad = 0,
    duplicates = 0,
    processed = 0,
    total = 0
  function error(message: string) {
    bad++
    if (errors.length < 20) errors.push(message)
  }
  function get(key: string, root: string) {
    const dataset = accounts.get(key) ?? account()
    accounts.set(key, dataset)
    const keys = folders.get(root) ?? new Set<string>()
    folders.set(root, keys.add(key))
    return dataset
  }
  const details = []
  for (const { path, file } of entries) {
    const kind = classify(path)
    const base = path.split('/').slice(0, -1)
    if (['battles', 'raw'].includes(base.at(-1) ?? '')) base.pop()
    const root = base.join('/')
    if (++processed % 50 === 0 || processed === entries.length) progress(processed)
    if (!kind) continue
    if (kind === 'raw') {
      details.push({ root, file })
      continue
    }
    try {
      if (kind === 'month') {
        let line = 0
        for await (const text of lines(file, 64 * 1024 * 1024, 256 * 1024)) {
          line++
          if (!text.trim()) continue
          if (++total > 250000) throw Error('记录数量超限')
          try {
            if (text.length > 256 * 1024) throw Error()
            const row = normalize(parse(text))
            const data = get(row.account, root)
            const prev = data.battles.get(row.id)
            if (prev) {
              duplicates++
              if (JSON.stringify(prev) !== JSON.stringify(row))
                error(file.name + ' 第 ' + line + ' 行重复且冲突，保留首条')
            } else data.battles.set(row.id, row)
          } catch {
            error(file.name + ' 第 ' + line + ' 行无效')
          }
        }
      } else {
        const doc = parse(await json_text(file)),
          id = valid_id(doc.accountId),
          payload = doc.payload
        if (
          !id ||
          !payload ||
          typeof payload !== 'object' ||
          Array.isArray(payload) ||
          !/^[A-Za-z0-9_-]+$/.test(doc.region ?? 'CN')
        )
          throw Error()
        const data = get((doc.region ?? 'CN') + '/' + id, root)
        if (doc.playerName) data.name = String(doc.playerName)
        if (kind === 'latest') {
          data.career = career(payload)
          data.latest_wtr = current_wtr(payload)
        } else {
          data.full_wtr = current_wtr(payload)
          for (const [key, v] of Object.entries<any>(payload.vehiclesMeta ?? {})) {
            if (!valid_id(key) || !v) continue
            data.meta.set(key, classify_vehicle(key, v))
            if (v?.userName || v?.name) data.names.set(key, String(v.userName || v.name))
          }
        }
      }
    } catch (e) {
      if (e instanceof Error && e.message.includes('超限')) throw e
      error(file.name + ' 读取失败')
    }
  }
  for (const { root, file } of details) {
    const keys = folders.get(root)
    const id = file.name.split('.')[0]
    if (keys?.size !== 1) {
      error(file.name + ' 无法确定所属账号')
      continue
    }
    const data = accounts.get([...keys][0])!
    if (data.battles.has(id)) data.raw.set(id, file)
  }
  if (!accounts.size) throw Error('没有可用战绩。请选择账号目录、月度 JSONL 或档案文件。' + (errors[0] ?? ''))
  return { accounts, info: { errors, bad, duplicates } }
}
export async function read_detail(data: Dataset, id: string) {
  const row = data.battles.get(id)
  if (!row) throw Error('找不到战斗')
  const file = data.raw.get(id)
  if (!file)
    return {
      row,
      players: [],
      notice: '未导入对应的原始结算，仅显示战斗摘要。',
    }
  try {
    const text = await json_text(file)
    const raw = parse(text)
    if (raw.accountId != null && valid_id(raw.accountId) !== row.account.split('/')[1]) throw Error()
    if (raw.arenaUniqueID != null && valid_id(raw.arenaUniqueID) !== id) throw Error()
    let players
    try {
      players = settlement(raw)
    } catch {
      return {
        row,
        raw_text: text,
        players: [],
        notice: '结算缺少完整队伍数据，可查看原始 JSON。',
      }
    }
    const sources = player_sources(
      text,
      row.account.split('/')[1],
      players.map((p) => p.id),
    )
    return {
      row,
      raw_text: text,
      players: players.map((p) => ({ ...p, source_json: sources[p.id] })),
      notice: '',
    }
  } catch {
    return { row, players: [], notice: '结算文件无法解析，仅显示战斗摘要。' }
  }
}
export type Detail = Awaited<ReturnType<typeof read_detail>>

type MarkSample = { rating: number; damage: number; time: number }
export function mark_range(samples: MarkSample[], target: number) {
  const below = samples.filter((s) => s.rating >= target - 3 && s.rating < target)
  const above = samples.filter((s) => s.rating >= target && s.rating <= target + 3)
  if (!below.length || !above.length) return '样本不足'
  const low = Math.max(...below.map((s) => s.damage))
  const high = Math.min(...above.map((s) => s.damage))
  return low >= high ? '样本冲突' : low + ' – ' + high
}
export async function read_marks(data: Dataset) {
  const groups = new Map<string, MarkSample[]>()
  const end = [...data.battles.values()].reduce((date, b) => (date > b.date ? date : b.date), '')
  if (!end) return {}
  const start = new Date(Date.parse(end) - 13 * 86400000).toISOString().slice(0, 10)
  for (const [id, file] of data.raw) {
    const b = data.battles.get(id)
    if (!b || b.mode !== '1' || b.date < start) continue
    try {
      const raw = parse(await json_text(file))
      const account = b.account.split('/')[1]
      if (
        valid_id(raw.arenaUniqueID) !== id ||
        (raw.accountId != null && valid_id(raw.accountId) !== account)
      )
        continue
      for (const v of Object.values<any>(raw.personal)) {
        if (valid_id(v?.accountDBID) !== account || valid_id(v.typeCompDescr) !== b.vehicle) continue
        const rating = numeric(v.damageRating),
          damage = numeric(v.movingAvgDamage)
        if (rating == null || rating <= 0 || rating > 100 || damage == null || damage <= 0) continue
        const list = groups.get(b.vehicle) ?? []
        list.push({ rating, damage, time: b.time })
        groups.set(b.vehicle, list)
        break
      }
    } catch {
      continue
    }
  }
  return Object.fromEntries(
    [...groups].map(([id, list]) => [
      id,
      {
        count: list.length,
        latest: list.reduce((a, b) => a.time > b.time ? a : b),
        ranges: [65, 85, 95].map((target) => mark_range(list, target)),
      },
    ]),
  )
}
export type Marks = Awaited<ReturnType<typeof read_marks>>
