<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { UsersRound, Swords, Eye, Package } from 'lucide-vue-next'
import { builds } from '../data/software'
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
    { title: '累计同步账号', value: stats.value?.totalUsers, unit: '个' },
    { title: '今日活跃账号', value: current?.todayActiveUsers, unit: '个' },
    { title: '今日参战账号', value: players, unit: '个' },
    { title: '累计战斗', value: stats.value?.totalBattles, unit: '场' },
    { title: '今日战斗', value: current?.todayBattles, unit: '场' },
    {
      title: '今日平均场次',
      value: current && players ? Number((current.todayBattles / players).toFixed(1)) : undefined,
      unit: '场',
    },
  ]
})
const traffic = computed(() => stats.value?.traffic)
const visits = computed(() => {
  const current = stats.value?.statsDate === today.value ? traffic.value : undefined
  return [
    { title: '累计访问量', value: traffic.value?.totalPv },
    { title: '累计访客时次', value: traffic.value?.totalUv },
    { title: '今日访问量', value: current?.todayPv },
    { title: '今日访客时次', value: current?.todayUv },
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
  now.value = last_attempt = Date.now()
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
  <section aria-label="履迹全站统计" class="platform">
    <div class="heading">
      <div>
        <div class="eyebrow">全站统计 · 北京时间</div>
        <h1>平台状态</h1>
      </div>
      <button class="secondary" :disabled="loading" @click="refresh">
        {{ loading ? '刷新中…' : failed ? '重试' : '立即刷新' }}
      </button>
    </div>
    <div role="status">
      <p v-if="failed" class="loss">统计刷新失败{{ stats ? '，保留上次读取的数据' : '' }}</p>
      <p v-else-if="!stats">正在读取全站统计…</p>
      <p v-else-if="stats.statsDate !== today">今日数据待归档</p>
    </div>
    <div class="pair">
      <section class="panel" v-for="(group, index) in [rows.slice(0, 3), rows.slice(3)]" :key="index">
        <h2><component :is="index ? Swords : UsersRound" />{{ index ? '战斗场次' : '同步账号' }}</h2>
        <dl>
          <div v-for="row in group" :key="row.title">
            <dt>{{ row.title }}</dt>
            <dd>
              <b>{{ row.value?.toLocaleString('zh-CN') ?? '—' }}</b>
              {{ row.unit }}
            </dd>
          </div>
        </dl>
      </section>
    </div>
    <section class="panel">
      <h2>归档进度</h2>
      <div v-if="stats">最近归档更新 {{ updated }}</div>
      <div>预计下次归档 {{ next_archive }}</div>
      <p>每 5 分钟检查一次，无新数据时保留上次更新时间。此页打开且可见时自动刷新。</p>
      <p>
        仅统计保有云端档案的账号。当天同步档案或有战斗归档即算活跃，每个账号只计一次。今日平均场次按参战账号计算。
      </p>
    </section>
    <section v-if="traffic" class="panel" aria-label="网站访问统计">
      <h2><eye />网站访问</h2>
      <dl>
        <div v-for="row in visits" :key="row.title">
          <dt>{{ row.title }}</dt>
          <dd>
            <b>{{ row.value?.toLocaleString('zh-CN') ?? '—' }}</b>
          </dd>
        </div>
      </dl>
      <p v-if="visits.some((row) => row.value == null)">今日数据待返回</p>
      <div>
        DCDN 每小时同步，最近同步
        {{ beijing_time(Date.parse(traffic.syncedAt)) }}
      </div>
      <p>访问量按页面浏览次数统计。访客每小时去重，跨小时重复计入。</p>
    </section>
    <section class="panel" aria-label="软件版本">
      <h2><package />软件版本</h2>
      <p>构建时间为北京时间，点击版本号查看更新日志。</p>
      <ul class="builds">
        <li v-for="{ name, path, release } in builds" :key="name">
          <strong>{{ name }}</strong>
          <router-link :to="path" :aria-label="name + '更新日志 v' + release.version">
            v{{ release.version }}
          </router-link>
          <time :datetime="release.builtAt">{{ beijing_time(Date.parse(release.builtAt)) }}</time>
        </li>
      </ul>
    </section>
  </section>
</template>
<style scoped>
@reference "@/app/styles/main.css";
.builds li {
  @apply grid items-center gap-x-3 py-3 text-sm;
  grid-template-columns: minmax(8em, 1fr) 6em 1fr;
  border-top: 1px solid var(--line);
}
.builds a {
  @apply justify-self-start font-semibold hover:underline;
  color: var(--gold);
}
.builds time {
  @apply text-right whitespace-nowrap;
  color: var(--mute);
}
@media (max-width: 700px) {
  .builds li {
    grid-template-columns: 1fr auto;
  }
  .builds time {
    @apply col-span-2 text-left text-xs;
  }
}
.platform {
  font-variant-numeric: tabular-nums;
}
.pair,
dl {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
h2 {
  display: flex;
  align-items: center;
  gap: 8px;
}
h2 svg {
  color: var(--gold);
  width: 20px;
}
dl {
  grid-template-columns: repeat(auto-fit, minmax(min(110px, 100%), 1fr));
  margin: 16px 0;
}
dt,
dd {
  color: var(--mute);
  font-size: 14px;
}
b {
  color: var(--gold);
  font-size: clamp(18px, 2vw, 26px);
  overflow-wrap: anywhere;
}
@media (max-width: 1100px) {
  .pair {
    display: block;
  }
}
</style>
