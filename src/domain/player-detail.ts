// 保留原始 JSON 的数值类型，大整数优先使用浏览器提供的原始数字文本。
export function parse_source(text: string, serialize = false) {
  return JSON.parse(text, (_key: string, v: unknown, context?: { source?: string }) => {
    if (
      typeof v === 'number' &&
      !Number.isSafeInteger(v) &&
      context?.source &&
      /^-?\d+$/.test(context.source)
    ) {
      const raw = (JSON as JSON & { rawJSON?: (s: string) => unknown }).rawJSON
      return serialize && raw ? raw(context.source) : context.source
    }
    return v
  })
}

// 只影响阅读视图。标准 JSON 转义由 parse_source 解码，额外处理嵌套文本里的可打印 Unicode。
export function battle_preview(text: string, readable: boolean) {
  let hidden = 0
  let decoded = 0
  const json = JSON.stringify(
    parse_source(text, true),
    (_key, value) => {
      if (!readable || typeof value !== 'string') return value
      if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) {
        hidden++
        const lost = value.includes('\ufffd') ? '，含替换字符' : ''
        return '［不可读数据，' + Array.from(value).length + ' 个字符' + lost + '］'
      }
      return value.replace(
        /(?<!\\)\\u(d[89ab][\da-f]{2})\\u(d[c-f][\da-f]{2})|(?<!\\)\\u([\da-f]{4})/gi,
        (source, high, low, unit) => {
          const char = unit
            ? String.fromCharCode(parseInt(unit, 16))
            : String.fromCharCode(parseInt(high, 16), parseInt(low, 16))
          if (!/^[\p{L}\p{N}\p{P}\p{S}]$/u.test(char) || char === '\\') return source
          decoded++
          return char
        },
      )
    },
    2,
  )
  return { json, hidden, decoded }
}

export function player_sources(text: string, owner: string, ids: string[]) {
  const doc = parse_source(text, true)
  const personal = doc.personal ?? {}
  const avatar_id = personal.avatar?.accountDBID
  const valid_owner = avatar_id == null || String(avatar_id) === owner
  const own_blocks = Object.entries<any>(personal).filter(
    ([, block]) => valid_owner && (block?.accountDBID == null || String(block.accountDBID) === owner),
  )
  const vehicles = new Map<string, Map<string, unknown>>()
  for (const [entity, list] of Object.entries<any>(doc.vehicles)) {
    for (const record of Array.isArray(list) ? list : [list]) {
      const id = String(record?.accountDBID)
      const group = vehicles.get(id) ?? new Map<string, unknown>()
      vehicles.set(id, group)
      if (!group.has(entity))
        group.set(entity, Array.isArray(list) ? list.filter((v) => String(v?.accountDBID) === id) : record)
    }
  }
  return Object.fromEntries(
    ids.map((id) => {
      const group = vehicles.get(id) ?? new Map<string, unknown>()
      const source: Record<string, unknown> = {}
      if (doc.players[id] != null) source.players = { [id]: doc.players[id] }
      if (doc.avatars?.[id] != null) source.avatars = { [id]: doc.avatars[id] }
      source.vehicles = Object.fromEntries(group)
      if (id === owner && own_blocks.length) source.personal = Object.fromEntries(own_blocks)
      else if (id !== owner) {
        // details 的键为目标实体编号或 实体编号_序号，数值均为导出者视角。
        const hits = own_blocks.flatMap(([key, block]) => {
          const matching = Object.entries(block?.details ?? {}).filter(([target]) => {
            const entity = /^(\d+)(?:_\d+)?$/.exec(target)?.[1]
            if (!entity || !group.has(entity)) return false
            const list = doc.vehicles[entity]
            return !Array.isArray(list) || list.every((v: any) => String(v?.accountDBID) === id)
          })
          return matching.length ? [[key, { details: Object.fromEntries(matching) }]] : []
        })
        if (hits.length) source.personal = Object.fromEntries(hits)
      }
      return [id, JSON.stringify(source, null, 2)]
    }),
  )
}

const labels: Record<string, string> = {
  name: '昵称',
  realName: '实际昵称',
  clanAbbrev: '军团简称',
  clanDBID: '军团 ID',
  team: '队伍',
  prebattleID: '组队编号',
  igrType: '网吧类型',
  accountDBID: '账号 ID',
  typeCompDescr: '车辆编号',
  health: '剩余生命值',
  maxHealth: '最大生命值',
  lifeTime: '存活时间（秒）',
  mileage: '行驶里程',
  damageDealt: '造成伤害',
  damageReceived: '承受伤害',
  damageBlockedByArmor: '装甲抵挡伤害',
  damageReceivedFromInvisibles: '来自未点亮敌人的伤害',
  potentialDamageReceived: '潜在承伤',
  damageAssisted: '协助伤害',
  damageAssistedRadio: '点亮协助',
  damageAssistedTrack: '断带协助',
  damageAssistedStun: '眩晕协助',
  damageAssistedSmoke: '烟幕协助',
  damageAssistedInspire: '鼓舞协助',
  sniperDamageDealt: '远距离伤害',
  equipmentDamageDealt: '装备伤害',
  damageRamming: '撞击伤害',
  damageBeforeTeamWasDamaged: '己方受损前造成的伤害',
  shots: '射击次数',
  directHits: '直接命中',
  directEnemyHits: '直接命中敌方',
  directTeamHits: '直接命中友军',
  piercings: '击穿次数',
  piercingEnemyHits: '击穿敌方',
  explosionHits: '爆炸命中',
  directHitsReceived: '受到直接命中',
  noDamageDirectHitsReceived: '未造成伤害的来弹命中',
  piercingsReceived: '被击穿次数',
  explosionHitsReceived: '受到爆炸命中',
  rickochetsReceived: '跳弹次数',
  kills: '击毁数',
  damaged: '击伤数',
  spotted: '点亮数',
  stunDuration: '眩晕时长',
  stunNum: '眩晕次数',
  stunned: '眩晕目标',
  killerID: '击毁者实体 ID',
  deathReason: '阵亡原因代码',
  deathCount: '阵亡次数',
  capturePoints: '占领点数',
  droppedCapturePoints: '防守点数',
  isFirstBlood: '首次击毁',
  isTeamKiller: '恶意击毁队友标记',
  tdamageDealt: '友军伤害',
  tkills: '友军击毁',
  credits: '银币',
  originalCredits: '原始银币',
  creditsPenalty: '银币处罚',
  boosterCredits: '储备加成银币',
  eventCredits: '活动银币',
  achievementCredits: '成就银币',
  creditsContributionIn: '获得补偿',
  creditsContributionOut: '支付补偿',
  autoRepairCost: '自动维修费用',
  autoLoadCost: '自动补给弹药费用',
  autoEquipCost: '自动补给消耗品费用',
  autoEquipBoostersCost: '自动补给指令费用',
  gold: '金币',
  crystal: '债券',
  xp: '经验',
  'xp/attack': '攻击经验',
  'xp/assist': '协助经验',
  'xp/other': '其他经验',
  freeXP: '全局经验',
  xpPenalty: '经验处罚',
  originalXP: '原始经验',
  achievementXP: '成就经验',
  xpByTmen: '乘员经验',
  achievements: '成就',
  inBattleAchievements: '战斗内成就',
  markOfMastery: '精通等级',
  marksOnGun: '炮管标记',
  damageRating: '伤害评级',
  playerRank: '玩家段位',
  badges: '徽章',
  hasBattlePass: '拥有战令',
  battlePassPoints: '战令点数',
  battlePassComplete: '战令完成',
  bpTopPoints: '战令排名积分',
  availablePoints: '可用点数',
  avatarKills: '玩家击毁',
  avatarDamageDealt: '玩家伤害',
  avatarDamaged: '玩家击伤',
  totalDamaged: '总击伤数',
  isPrematureLeave: '提前离场',
  watchedBattleToTheEnd: '观战至结束',
  questsProgress: '任务进度',
  details: '交战明细',
  crits: '暴击记录',
  fire: '起火',
  fairplayViolations: '违规记录',
  flagActions: '旗帜操作',
  index: '序号',
}
export function field_rows(block: unknown) {
  const rows: { key: string; label: string; value: string }[] = []
  function visit(v: unknown, key: string, label: string) {
    if (v !== null && typeof v === 'object') {
      const children = Object.entries(v)
      if (children.length) {
        for (const [k, item] of children)
          visit(
            item,
            Array.isArray(v) ? key + '[' + k + ']' : key ? key + '.' + k : k,
            Object.hasOwn(labels, k) ? labels[k] : label,
          )
        return
      }
    }
    rows.push({ key, label, value: typeof v === 'string' && v ? v : JSON.stringify(v) })
  }
  visit(block, '', '')
  return rows
}
