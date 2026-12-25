import { map_key } from './map-names'
import { classify_vehicle, vehicle_term, type VehicleInfo } from './catalog'
import { z } from 'zod'

const id = z.union([z.string().regex(/^\d+$/), z.number().int().nonnegative().transform(String)])
const rating = z.number().int().positive().nullish().catch(null)
const delta = z.number().int().nullish().catch(null)
const summary = z.object({
  schemaVersion: z.union([z.literal(1), z.literal('1.0')]).optional(),
  accountId: id,
  region: z
    .string()
    .regex(/^[A-Za-z0-9_-]+$/)
    .default('CN'),
  arenaUniqueID: id,
  result: z.enum(['win', 'draw', 'loss']),
  battleTime: z.union([z.string(), z.number()]),
  typeCompDescr: id.nullish(),
  arenaTypeID: id.nullish(),
  bonusType: id.nullish(),
  damageDealt: z.number().nullish(),
  damageAssisted: z.number().nullish(),
  damageBlockedByArmor: z.number().nullish(),
  kills: z.number().nullish(),
  xp: z.number().nullish(),
  credits: z.number().nullish(),
  netCredits: z.number().nullish(),
  creditsExpense: z.number().nullish(),
  survived: z.boolean().nullish(),
  globalRating: rating,
  wtr: rating,
  globalRatingDelta: delta,
  wtrDelta: delta,
  ratingCapturedAt: z.string().nullish().catch(null),
  ratingScope: z
    .enum(['single', 'batch', 'snapshot', 'historical', 'unavailable'])
    .nullish()
    .catch('unavailable'),
  source: z.string().optional(),
})
export function local_time(ms: number) {
  return new Date(ms + 28800000).toISOString().slice(0, 19).replace('T', ' ')
}
export function timestamp(value: number | string) {
  const n = Number(value)
  const ms = Number.isFinite(n) ? (n < 1e11 ? n * 1000 : n) : Date.parse(String(value))
  if (
    !Number.isSafeInteger(ms) ||
    ms <= 0 ||
    ms > 253402271999999 ||
    (!Number.isFinite(n) && !/^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:?\d\d)$/i.test(String(value)))
  )
    throw Error('时间无效')
  return ms
}
export function normalize(input: unknown) {
  const s = summary.parse(input)
  const time = timestamp(s.battleTime)
  const scope =
    s.ratingScope ?? (s.source === 'replay' || s.source === 'battle_results_disk' ? 'historical' : 'snapshot')
  const available = scope !== 'historical' && scope !== 'unavailable'
  let captured = time
  if (s.ratingCapturedAt) {
    try {
      captured = timestamp(s.ratingCapturedAt)
    } catch {
      /* 旧文件沿用战斗时间 */
    }
  }
  const points = s.damageDealt != null && s.damageAssisted != null ? s.damageDealt + s.damageAssisted : null
  const gross_rate = points && s.credits != null ? s.credits / points : null
  const net_rate = points && s.netCredits != null ? s.netCredits / points : null
  const discrepancy =
    s.credits != null &&
    s.creditsExpense != null &&
    s.netCredits != null &&
    s.credits - s.creditsExpense !== s.netCredits
  return {
    account: s.region + '/' + s.accountId,
    id: s.arenaUniqueID,
    version: s.schemaVersion,
    source: s.source,
    captured,
    rating_scope: scope,
    pr: available ? (s.globalRating ?? null) : null,
    wtr: available ? (s.wtr ?? null) : null,
    pr_delta: scope === 'single' && s.globalRating ? (s.globalRatingDelta ?? null) : null,
    wtr_delta: scope === 'single' && s.wtr ? (s.wtrDelta ?? null) : null,
    time,
    date: local_time(time).slice(0, 10),
    result: s.result,
    vehicle: s.typeCompDescr ?? 'unknown',
    map: map_key(s.arenaTypeID),
    arena_type_id: s.arenaTypeID ?? '',
    mode: s.bonusType ?? '',
    damage: s.damageDealt ?? null,
    assist: s.damageAssisted ?? null,
    blocked: s.damageBlockedByArmor ?? null,
    kills: s.kills ?? null,
    xp: s.xp ?? null,
    survived: s.survived ?? null,
    credits: s.credits ?? null,
    expense: s.creditsExpense ?? null,
    net: s.netCredits ?? null,
    points,
    gross_rate,
    net_rate,
    discrepancy,
  }
}
export type Battle = ReturnType<typeof normalize>
export type Filters = Record<string, string>
function economy(rows: Battle[]) {
  function totals(key: 'credits' | 'expense' | 'net') {
    let n = 0,
      sum = 0,
      points = 0,
      earned = 0,
      paired = 0
    for (const b of rows) {
      const value = b[key]
      if (value == null) continue
      n++
      sum += value
      if (b.points != null) {
        points += b.points
        earned += value
        paired++
      }
    }
    return {
      sum: n ? sum : null,
      mean: n ? sum / n : null,
      rate: points > 0 ? earned / points : null,
      n,
      paired,
      points,
    }
  }
  const gross = totals('credits'),
    cost = totals('expense'),
    profit = totals('net')
  return {
    gross,
    cost,
    profit,
    profitable: rows.filter((b) => b.net != null && b.net > 0).length,
    losing: rows.filter((b) => b.net != null && b.net < 0).length,
    discrepancies: rows.filter((b) => b.discrepancy).length,
    zero: rows.filter((b) => b.points === 0).length,
  }
}
export function aggregate(rows: Battle[]) {
  const count = rows.length
  function metric(key: 'damage' | 'assist' | 'points' | 'blocked' | 'kills' | 'xp' | 'net' | 'survived') {
    let sum = 0,
      n = 0
    for (const b of rows)
      if (b[key] != null) {
        sum += Number(b[key])
        n++
      }
    return { n, value: n ? (key === 'net' ? sum : sum / n) : null }
  }
  const wins = rows.filter((b) => b.result === 'win').length
  const draws = rows.filter((b) => b.result === 'draw').length
  return {
    count,
    economy: economy(rows),
    wins,
    draws,
    losses: count - wins - draws,
    rate: count ? wins / count : null,
    damage: metric('damage'),
    assist: metric('assist'),
    points: metric('points'),
    blocked: metric('blocked'),
    xp: metric('xp'),
    kills: metric('kills'),
    net: metric('net'),
    survived: metric('survived'),
  }
}
export function group(rows: Battle[], key: 'vehicle' | 'date' | 'map') {
  const groups = new Map<string, Battle[]>()
  for (const b of rows) {
    const list = groups.get(b[key]) ?? []
    list.push(b)
    groups.set(b[key], list)
  }
  return Array.from(groups, ([id, list]) => ({ id, ...aggregate(list) }))
}
function compare(a: number | null, b: number | null, ascending = false) {
  if (a == null || b == null) return Number(a == null) - Number(b == null)
  return ascending ? a - b : b - a
}
export function signed(value: number | null) {
  return value == null ? '—' : (value > 0 ? '+' : '') + value
}
function rating_series(rows: Battle[]) {
  const batches = new Set<string>()
  const samples = []
  for (const { account, captured, pr, wtr, pr_delta, wtr_delta, rating_scope } of rows) {
    if (pr == null && wtr == null) continue
    if (rating_scope === 'batch') {
      const key = account + '/' + captured
      if (batches.has(key)) continue
      batches.add(key)
    }
    samples.push({ captured, pr, wtr, pr_delta, wtr_delta, rating_scope })
  }
  return samples.sort((a, b) => a.captured - b.captured)
}
export function query(rows: Battle[], f: Filters, meta: ReadonlyMap<string, VehicleInfo> = new Map()) {
  const fallback = new Map<string, VehicleInfo>()
  function info(id: string) {
    const known = meta.get(id) ?? fallback.get(id)
    if (known) return known
    const entry = classify_vehicle(id)
    fallback.set(id, entry)
    return entry
  }
  const term = vehicle_term(String(f.vehicle_q ?? ''))
  const filtered = rows.filter(
    (b) =>
      (!f.start || b.date >= f.start) &&
      (!f.end || b.date <= f.end) &&
      (!f.mode || b.mode === f.mode) &&
      (!f.map || b.map === f.map) &&
      (!f.role || info(b.vehicle).role === f.role) &&
      (!f.kind || info(b.vehicle).kind === f.kind) &&
      (!f.tier || info(b.vehicle).tier === f.tier) &&
      (!term || info(b.vehicle).search.includes(term)) &&
      (!f.vehicle || b.vehicle === f.vehicle) &&
      (!f.result || b.result === f.result) &&
      (f.income !== 'profit' || (b.net != null && b.net > 0)) &&
      (f.income !== 'loss' || (b.net != null && b.net < 0)) &&
      (f.income !== 'zero' || b.net === 0) &&
      (f.income !== 'mismatch' || b.discrepancy),
  )
  // 近期窗口始终按战斗时间取样，与流水列表的展示排序互相独立。
  filtered.sort((a, b) => b.time - a.time)
  const latest = filtered[0]?.date
  const periods = latest
    ? [
        ...[20, 50, 100]
          .filter((n) => filtered.length >= n)
          .map((n) => ({
            label: '近 ' + n + ' 场',
            ...aggregate(filtered.slice(0, n)),
          })),
        ...[1, 7, 30].map((n) => {
          const start = new Date(Date.parse(latest) - (n - 1) * 86400000).toISOString().slice(0, 10)
          return {
            label: n === 1 ? '最近一天' : '近 ' + n + ' 天',
            ...aggregate(filtered.filter((b) => b.date >= start)),
          }
        }),
      ]
    : []
  const sort = f.sort
  if (sort)
    filtered.sort((a, b) => {
      if (sort === 'old') return a.time - b.time
      if (sort === 'loss') return compare(a.net, b.net, true)
      if (
        sort === 'credits' ||
        sort === 'expense' ||
        sort === 'net' ||
        sort === 'gross_rate' ||
        sort === 'net_rate' ||
        sort === 'damage' ||
        sort === 'points'
      ) {
        return compare(a[sort], b[sort]) || b.time - a.time
      }
      return b.time - a.time
    })
  const page = Math.min(Math.max(1, Math.trunc(+f.page) || 1), Math.max(1, Math.ceil(filtered.length / 20)))
  function breakdown(key: 'map' | 'vehicle', order: string) {
    return group(filtered, key).sort((a, b) => {
      if (order === 'low_rate') return compare(a.rate, b.rate, true)
      if (order === 'survived') return compare(a.survived.value, b.survived.value)
      if (order === 'rate') return compare(a.rate, b.rate)
      if (
        order === 'kills' ||
        order === 'xp' ||
        order === 'damage' ||
        order === 'assist' ||
        order === 'points'
      )
        return compare(a[order].value, b[order].value)
      const left = a.economy,
        right = b.economy
      if (order === 'net') return compare(left.profit.sum, right.profit.sum)
      if (order === 'mean') return compare(left.profit.mean, right.profit.mean)
      if (order === 'gross_rate') return compare(left.gross.rate, right.gross.rate)
      if (order === 'net_rate') return compare(left.profit.rate, right.profit.rate)
      if (order === 'credits') return compare(left.gross.mean, right.gross.mean)
      return b.count - a.count
    })
  }
  return {
    latest,
    periods,
    stats: aggregate(filtered),
    ratings: rating_series(filtered),
    vehicles: breakdown('vehicle', f.order),
    maps: breakdown('map', f.map_order),
    days: group(filtered, 'date').sort((a, b) => a.id.localeCompare(b.id)),
    page,
    rows: filtered.slice((page - 1) * 20, page * 20),
  }
}
export type Report = ReturnType<typeof query>
export function valid_id(value: unknown) {
  return id.safeParse(value).data
}
export function numeric(v: unknown) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null
}
export function settlement(raw: any) {
  if (!raw?.vehicles || !raw.players) throw Error('缺少队伍数据')
  const players = new Map<
    string,
    {
      name: string
      team: string
      assist: number | null
      alive: boolean | null
      damage: number | null
      kills: number | null
      xp: number | null
      vehicle: string
      id: string
    }
  >()
  for (const list of Object.values(raw.vehicles)) {
    for (const v of Array.isArray(list) ? list : [list]) {
      const id = valid_id(v?.accountDBID)
      if (!id) continue
      const p = raw.players[id]
      const prev = players.get(id)
      function add(key: 'assist' | 'damage' | 'xp' | 'kills', value: unknown) {
        const n = numeric(value)
        return n == null ? (prev?.[key] ?? null) : (prev?.[key] ?? 0) + n
      }
      const parts = [v.damageAssistedRadio, v.damageAssistedTrack, v.damageAssistedStun].map(numeric)
      const assist =
        numeric(v.damageAssisted) ??
        (parts.some((n) => n !== null) ? parts.reduce<number>((sum, n) => sum + (n ?? 0), 0) : null)
      players.set(id, {
        id,
        assist: add('assist', assist),
        alive: numeric(v.health) != null ? v.health > 0 : null,
        name: String(p?.name ?? '未知玩家'),
        team: String(p?.team ?? v.team ?? '?'),
        damage: add('damage', v.damageDealt),
        kills: add('kills', v.kills),
        xp: add('xp', v.xp),
        vehicle: [prev?.vehicle, valid_id(v.typeCompDescr)].filter(Boolean).join(' / '),
      })
    }
  }
  if (!players.size) throw Error('无法关联玩家')
  return [...players.values()].sort((a, b) => (b.damage ?? -1) - (a.damage ?? -1))
}
