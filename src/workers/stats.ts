import { map_name } from '../domain/map-names'
import { classify_vehicle, vehicle_name } from '../domain/catalog'
import { read_marks, read_files, read_detail, type Dataset } from '../data/import'
import { query, type Filters } from '../domain/battle'
export function describe(key: string, data: Dataset) {
  const rows = [...data.battles.values()]
  const dates = rows.map((b) => b.date).sort()
  return {
    key,
    manual_wtr: null as number | null,
    name: data.name,
    career: { ...data.career, wtr: data.latest_wtr ?? data.full_wtr },
    meta: Object.fromEntries(
      [...new Set(rows.map((b) => b.vehicle))].map((id) => [id, data.meta.get(id) ?? classify_vehicle(id)]),
    ),
    count: rows.length,
    first: dates[0],
    last: dates.at(-1),
    maps: [...new Set(rows.map((b) => b.map))].sort((a, b) =>
      map_name(a).localeCompare(map_name(b), 'zh-CN'),
    ),
    modes: [...new Set(rows.map((b) => b.mode))].filter(Boolean).sort((a, b) => Number(a) - Number(b)),
    names: Object.fromEntries(
      [...new Set(rows.map((b) => b.vehicle))].map((id) => [
        id,
        data.names.get(id) || (id === 'unknown' ? '未知车辆' : vehicle_name(id)),
      ]),
    ),
    catalog: Object.fromEntries(data.names),
  }
}
export type Account = ReturnType<typeof describe>
let accounts = new Map<string, Dataset>()
self.onmessage = async ({ data }) => {
  try {
    if (data.entries) {
      const result = await read_files(data.entries, (n) => self.postMessage({ progress: n }))
      accounts = result.accounts
      self.postMessage({
        accounts: Array.from(accounts, ([key, value]) => describe(key, value)),
        info: result.info,
      })
    } else {
      const dataset = accounts.get(data.key)!
      if (data.marks) {
        self.postMessage({ marks: await read_marks(dataset), key: data.key })
        return
      }
      if (data.raw && dataset.battles.has(data.id)) dataset.raw.set(data.id, data.raw)
      const filters: Filters = data.filters
      const report = query([...dataset.battles.values()], filters, dataset.meta)
      const detail = data.id ? await read_detail(dataset, data.id) : null
      self.postMessage({ report, detail, seq: data.seq })
    }
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : '读取失败',
      seq: data.seq,
    })
  }
}
