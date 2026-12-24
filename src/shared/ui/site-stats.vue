<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { UsersRound, Swords, CalendarDays } from 'lucide-vue-next'
import { z } from 'zod'
const count = z.number().int().nonnegative().safe()
const schema = z.object({
  totalUsers: count,
  totalBattles: count,
  todayBattles: count,
  statsDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  updatedAt: z.string().datetime(),
})
const stats = ref<z.infer<typeof schema>>()
const failed = ref(false)
const loading = ref(false)
const now = ref(Date.now())
const interval = 15 * 60 * 1000
let timer: number
let last_attempt = 0
let request: AbortController | undefined
const today = computed(() => new Date(now.value + 8 * 3600000).toISOString().slice(0, 10))
const rows = computed(() => [
  { title: '云端账号', value: stats.value?.totalUsers, unit: '个', icon: UsersRound },
  { title: '累计战斗', value: stats.value?.totalBattles, unit: '场', icon: Swords },
  {
    title: '今日战斗',
    value: stats.value?.statsDate === today.value ? stats.value.todayBattles : undefined,
    unit: '场',
    icon: CalendarDays,
  },
])
const updated = computed(() =>
  stats.value
    ? new Date(Date.parse(stats.value.updatedAt) + 8 * 3600000).toISOString().slice(0, 16).replace('T', ' ')
    : '',
)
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
function check() {
  now.value = Date.now()
  if (!document.hidden && now.value - last_attempt >= interval) void refresh()
}
onMounted(() => {
  void refresh()
  timer = window.setInterval(check, 60000)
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
      <span>仅统计已同步至履迹的游戏账号及已归档战斗，按北京时间（UTC+08:00）计日。</span>
      <span v-if="stats">更新于 {{ updated }}</span>
      <span v-if="failed">统计刷新失败 <button :disabled="loading" @click="refresh">重试</button></span>
      <span v-else-if="!stats">正在读取全站统计…</span>
      <span v-else-if="stats.statsDate !== today">今日数据待归档</span>
    </div>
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
  grid-template-columns: repeat(3, 1fr);
  max-width: 800px;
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
@media (max-width: 480px) {
  .metric {
    font-size: 12px;
  }
  .metric span {
    gap: 3px;
  }
  .metric svg {
    width: 14px;
  }
}
</style>
