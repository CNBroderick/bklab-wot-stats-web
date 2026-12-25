import { special_ids, premium_ids } from './vehicle-ids'
import { vehicle_list } from './vehicle-list'

// bonusType 代表战斗队列，不等于地图玩法或 guiType。
const modes: Record<string, string> = {
  1: '标准模式',
  2: '训练模式',
  4: '赛事',
  5: '军团战',
  6: '新手教学',
  7: '团队战模式',
  8: '历史战',
  9: '活动战',
  10: '冲突战',
  11: '攻城战',
  12: '天梯战',
  13: '领土战',
  16: '训练场',
  18: '攻坚战',
  19: '围猎战',
  14: '常规赛事',
  15: '军团赛事',
  20: '冲突战',
  21: '攻城战',
  22: '排位赛',
  24: '战役模式',
  25: '战役训练',
  26: '活动战',
  27: '前线模式',
  28: '前线训练',
  29: '钢铁猎手 · 单人',
  30: '钢铁猎手 · 小队',
  31: '活动赛事',
  34: '钢铁猎手 · 单人训练',
  35: '钢铁猎手 · 小队训练',
  36: '周末乱斗',
  37: '侦察任务',
  38: '地图勘察',
  42: '街机模式',
  43: '天梯战',
  44: '热身模式',
  47: '天梯赛事',
  48: '天梯训练',
  49: '轻量级天梯战',
  100: '剧情模式 · 教学',
  101: '限时活动',
  102: '限时活动',
  104: '剧情模式',
  107: '星火燎原',
  108: '星火燎原',
  109: '星火燎原',
}
export function mode_name(id: string) {
  return id ? (modes[id] ?? '未知模式') + ' #' + id : '模式未知'
}
export const roles: Record<string, string> = {
  role_HT_assault: '突击型重型坦克',
  role_HT_break: '突破型重型坦克',
  role_HT_universal: '全能型重型坦克',
  role_HT_support: '支援型重型坦克',
  role_MT_assault: '突击型中型坦克',
  role_MT_universal: '全能型中型坦克',
  role_MT_support: '支援型中型坦克',
  role_MT_sniper: '狙击型中型坦克',
  role_LT_universal: '全能型轻型坦克',
  role_LT_scout: '侦察型轻型坦克',
  role_LT_support: '支援型轻型坦克',
  role_ATSPG_universal: '全能型自行反坦克炮',
  role_ATSPG_assault: '突击型自行反坦克炮',
  role_ATSPG_support: '支援型自行反坦克炮',
  role_ATSPG_sniper: '狙击型自行反坦克炮',
  role_SPG: '自行火炮',
  NotDefined: '未指定角色',
  unknown: '角色未知',
}
export function role_name(role: string) {
  return roles[role] ?? role
}
export const kinds = { premium: '金币车', special: '特种车', standard: '银币车', unknown: '类型未知' }
type Meta = {
  roleLabel?: unknown
  isPremium?: boolean
  isSpecial?: boolean
  level?: unknown
  name?: string
  userName?: string
  shortUserName?: string
}
export function vehicle_term(value: string) {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s_.·:‐‑–—-]+/g, '')
}
export function tier_label(tier: string) {
  return tier === 'unknown' ? '等级未知' : tier + ' 级'
}
export function vehicle_name(id: string) {
  const row = vehicle_list[id]
  return row?.[1] || row?.[2] || '未知车辆 #' + id
}
export function classify_vehicle(id: string, v?: Meta) {
  const role = typeof v?.roleLabel === 'string' && v.roleLabel ? v.roleLabel : 'unknown'
  let kind: keyof typeof kinds = 'unknown'
  // 优先采纳明确的特种车标志，旧档案的 isPremium 同时包含金币车和特种车。
  if (v?.isSpecial === true) kind = 'special'
  else if (v?.isPremium === false) kind = 'standard'
  else if (v?.isSpecial === false && v.isPremium === true) kind = 'premium'
  else if (special_ids.has(id)) kind = 'special'
  else if (premium_ids.has(id)) kind = 'premium'
  const fallback = vehicle_list[id]
  const level = String(v?.level ?? '')
  const tier = /^([1-9]|1[01])$/.test(level) ? level : String(fallback?.[0] ?? 'unknown')
  const search = [
    id,
    v?.userName,
    v?.shortUserName,
    v?.name,
    ...(!v?.userName || v.name ? [fallback?.[1], fallback?.[2]] : []),
  ]
    .filter(Boolean)
    .map((s) => vehicle_term(String(s)))
    .join('|')
  return { kind, role, tier, search }
}
export type VehicleInfo = ReturnType<typeof classify_vehicle>
export function current_wtr(p: any) {
  const w = p?.wtrInfo
  const values = [
    p?.wtr,
    p?.wtrPoints,
    p?.wtrRating,
    w?.statsAttrs?.wtr,
    w?.statsAttrs?.wtrPoints,
    w?.IAchievements20Controller?.getWtrPoints,
    w?.record_achievements20_wtr,
    w?.record_total_wtr,
  ]
  return values.find((v): v is number => Number.isSafeInteger(v) && v > 0) ?? null
}
