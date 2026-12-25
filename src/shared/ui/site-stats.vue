<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  UsersRound,
  Swords,
  CalendarDays,
  UserCheck,
  Crosshair,
  ChartColumn,
  Eye,
  Users,
  CalendarClock,
  Clock,
} from 'lucide-vue-next'
import { z } from 'zod'
const count = z.number().int().nonnegative().safe()
const schema = z.object({
  traffic: z
    .object({
      totalPv: count,
      totalUv: count,
      todayPv: count.nullable(),
      todayUv: count.nullable(),
      syncedAt: z.string().datetime(),
    })
    .optional()
    .catch(undefined),
  totalUsers: count,
  totalBattles: count,
  todayActiveUsers: count.optional(),
  todayBattleUsers: count.optional(),
  todayBattles: count,
  statsDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  updatedAt: z.string().datetime(),
})
const stats = ref<z.infer<typeof schema>>()
const failed = ref(false)
const loading = ref(false)
const now = ref(Date.now())
const interval = 5 * 60 * 1000
let timer: number
let last_attempt = 0
let request: AbortController | undefined
const today = computed(() => new Date(now.value + 8 * 3600000).toISOString().slice(0, 10))
const rows = computed(() => {
  const current = stats.value?.statsDate === today.value ? stats.value : undefined
  const players = current?.todayBattleUsers
  return [
    { title: '累计同步账号', value: stats.value?.totalUsers, unit: '个', icon: UsersRound },
    { title: '今日活跃账号', value: current?.todayActiveUsers, unit: '个', icon: UserCheck },
    { title: '今日参战账号', value: players, unit: '个', icon: Crosshair },
    { title: '累计战斗', value: stats.value?.totalBattles, unit: '场', icon: Swords },
    { title: '今日战斗', value: current?.todayBattles, unit: '场', icon: CalendarDays },
    {
      title: '今日平均场次',
      value: current && players ? Number((current.todayBattles / players).toFixed(1)) : undefined,
      unit: '场',
      icon: ChartColumn,
    },
  ]
})
const traffic = computed(() => stats.value?.traffic)
const visits = computed(() => {
  const current = stats.value?.statsDate === today.value ? traffic.value : undefined
  return [
    { title: '累计访问量', value: traffic.value?.totalPv, icon: Eye },
    { title: '累计访客时次', value: traffic.value?.totalUv, icon: Users },
    { title: '今日访问量', value: current?.todayPv, icon: CalendarClock },
    { title: '今日访客时次', value: current?.todayUv, icon: Clock },
  ]
})
function beijing_time(ms: number) {
  return new Date(ms + 8 * 3600000).toISOString().slice(0, 16).replace('T', ' ')
}
const updated = computed(() => stats.value && beijing_time(Date.parse(stats.value.updatedAt)))
const next_archive = computed(() => beijing_time((Math.floor(now.value / interval) + 1) * interval))
async function refresh() {
  if (loading.value) return
  loading.value = true
  last_attempt = Date.now()
  request = new AbortController()
  const timeout = window.setTimeout(() => request?.abort(), 8000)
  try {
    const result = await fetch('https://wot-cdn.ly.run/public/stats.json', {
      credentials: 'omit',
      signal: request.signal,
    })
    if (!result.ok) throw Error()
    stats.value = schema.parse(await result.json())
    failed.value = false
  } catch {
    failed.value = true
  } finally {
    clearTimeout(timeout)
    loading.value = false
  }
}
// 等待归档执行及 CDN 的 60 秒缓存过期，每轮只读取一次。
function refresh_slot(ms: number) {
  return Math.floor((ms - 70000) / interval)
}
function check() {
  now.value = Date.now()
  if (!document.hidden && refresh_slot(now.value) > refresh_slot(last_attempt)) void refresh()
}
onMounted(() => {
  void refresh()
  timer = window.setInterval(check, 1000)
  document.addEventListener('visibilitychange', check)
})
onUnmounted(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', check)
  request?.abort()
})
</script>
<template>
  <section class="site-stats" aria-label="履迹全站统计">
    <div class="totals">
      <div v-for="row in rows" :key="row.title" class="metric">
        <span><component :is="row.icon" />{{ row.title }}</span>
        <div>
          <b>{{ row.value?.toLocaleString('zh-CN') ?? '—' }}</b> {{ row.unit }}
        </div>
      </div>
    </div>
    <div class="caption">
      <span
        >仅统计保有云端档案的游戏账号，按北京时间计日。今日同步档案或有今日归档战斗即算活跃，每个账号只计一次。</span
      >
      <span>今日平均场次按参战账号计算，仅本地使用不计入统计。</span>
      <span v-if="stats">最近归档更新 {{ updated }}</span>
      <span>预计下次归档 {{ next_archive }}</span>
      <span>每 5 分钟检查一次，无新数据时保留上次更新时间。</span>
      <span v-if="failed">统计刷新失败 <button :disabled="loading" @click="refresh">重试</button></span>
      <span v-else-if="!stats">正在读取全站统计…</span>
      <span v-else-if="stats.statsDate !== today">今日数据待归档</span>
    </div>
    <section v-if="traffic" class="traffic" aria-label="网站访问统计">
      <div class="totals">
        <div v-for="row in visits" :key="row.title" class="metric">
          <span><component :is="row.icon" />{{ row.title }}</span>
          <div>
            <b>{{ row.value?.toLocaleString('zh-CN') ?? '—' }}</b> 次
          </div>
        </div>
      </div>
      <div class="caption">
        <span>官网访问量按页面浏览次数统计。访客每小时去重，同一访客跨小时会重复计入。</span>
        <span
          >DCDN 每小时同步，数据有延迟。最近同步
          {{ beijing_time(Date.parse(traffic.syncedAt)) }}（北京时间）</span
        >
        <span v-if="visits.some((row) => row.value == null)">今日数据待返回</span>
      </div>
    </section>
  </section>
</template>
<style scoped>
.site-stats {
  margin: 36px auto 0;
  border-top: 1px solid var(--line);
  padding-top: 22px;
}
.totals {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  max-width: 1080px;
  margin: auto;
}
.metric {
  text-align: center;
  font-size: 13px;
  color: var(--mute);
}
.metric + .metric {
  border-left: 1px solid var(--line);
}
.metric span,
.caption {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.metric svg {
  width: 16px;
  height: 16px;
}
.metric b {
  color: var(--gold);
  font-size: clamp(19px, 2vw, 26px);
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.caption {
  color: var(--mute);
  font-size: 12px;
  flex-wrap: wrap;
  gap: 3px 12px;
  margin-top: 14px;
  text-align: center;
}
.caption button {
  display: inline;
  color: var(--gold);
  text-decoration: underline;
}
@media (max-width: 1120px) {
  .totals {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    row-gap: 16px;
  }
  .metric:nth-child(4) {
    border-left: none;
  }
}
@media (max-width: 480px) {
  .metric {
    font-size: 12px;
  }
  .metric span {
    gap: 3px;
  }
  .metric svg {
    display: none;
  }
}
.traffic {
  max-width: 1080px;
  margin: 18px auto 0;
  padding-top: 18px;
  border-top: 1px solid var(--line);
}
.traffic .totals {
  grid-template-columns: repeat(4, minmax(0, 1fr));
}
.traffic .metric + .metric {
  border-left: 1px solid var(--line);
}
@media (max-width: 720px) {
  .traffic .totals {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .traffic .metric:nth-child(3) {
    border-left: none;
  }
}
</style>
