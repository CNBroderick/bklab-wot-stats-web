<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Trophy, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-vue-next'
import { kinds, roles, tier_label, vehicle_name } from '../domain/catalog'
import { vehicle_list } from '../domain/vehicle-list'
import { local_time } from '../domain/battle'

interface Ranking {
  scanned: number
  matched: number
  total: number
  page: number
  pageSize: number
  updatedAt: string | null
  items: {
    rank: number
    score: number
    vehicle: string | null
    player: { accountId: string; playerName: string } | null
  }[]
}
const metrics = {
  damage: '伤害',
  assist: '协助',
  points: '标伤',
  xp: '经验',
  credits: '银币收入',
  net: '净收益',
  blocked: '格挡',
  kills: '击毁',
}
const types = {
  LT: '轻型坦克',
  MT: '中型坦克',
  HT: '重型坦克',
  TD: '自行反坦克炮',
  SPG: '自行火炮',
  unknown: '车型未知',
}
const filters = [
  {
    key: 'tier',
    label: '车辆等级',
    choices: Object.fromEntries(
      [...Array.from({ length: 11 }, (_, i) => String(i + 1)), 'unknown'].map((v) => [v, tier_label(v)]),
    ),
  },
  { key: 'type', label: '车型', choices: types },
  { key: 'kind', label: '车辆类型', choices: kinds },
  { key: 'role', label: '战场角色', choices: roles },
]
const route = useRoute(),
  router = useRouter()
const board = ref<Ranking>(),
  error = ref(false),
  loading = ref(false),
  refresh = ref(0)
function today() {
  return local_time(Date.now()).slice(0, 10)
}
const selection = computed(() => {
  const q = route.query
  const period = typeof q.period === 'string' && /^\d{4}-\d{2}(-\d{2})?$/.test(q.period) ? q.period : today()
  const metric = typeof q.metric === 'string' && Object.hasOwn(metrics, q.metric) ? q.metric : 'damage'
  const result: Record<string, string> = { period, metric }
  for (const { key, choices } of filters) {
    const value = q[key]
    if (typeof value === 'string' && Object.hasOwn(choices, value)) result[key] = value
  }
  if (typeof q.page === 'string' && /^(?:[2-9]|1[0-9]|20)$/.test(q.page)) result.page = q.page
  return result
})
const monthly = computed(() => selection.value.period.length === 7)
const label = computed(() => metrics[selection.value.metric as keyof typeof metrics])
const pages = computed(() => (board.value ? Math.ceil(board.value.total / board.value.pageSize) : 0))
function change(key: string, value: string) {
  const query = { ...selection.value }
  delete query.page
  if (value) query[key] = value
  else delete query[key]
  router.replace({ path: '/rankings', query })
}
function switch_period(month: boolean) {
  const date = selection.value.period.slice(0, 7)
  change('period', month ? date : date === today().slice(0, 7) ? today() : date + '-01')
}
function set_period(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.value && input.validity.valid) change('period', input.value)
  else input.value = selection.value.period
}
watch(
  [selection, refresh],
  async (_, __, cleanup) => {
    if (route.path !== '/rankings') return
    const controller = new AbortController()
    cleanup(() => controller.abort())
    loading.value = true
    error.value = false
    board.value = undefined
    try {
      const response = await fetch(
        'https://wot-api.ly.run/v1/rankings?' + new URLSearchParams(selection.value),
        {
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
        },
      )
      if (!response.ok) throw Error()
      const result = await response.json()
      if (!controller.signal.aborted) board.value = result
    } catch {
      if (!controller.signal.aborted) error.value = true
    } finally {
      if (!controller.signal.aborted) loading.value = false
    }
  },
  { immediate: true },
)
</script>
<template>
  <div class="rankings">
    <div class="eyebrow">360 国服 · TOP 1000</div>
    <div class="title-line">
      <h1>单场战绩榜</h1>
      <button class="secondary" :disabled="loading" @click="refresh++"><refresh-cw />刷新</button>
    </div>
    <p>全站已归档战斗 · 北京时间 · 每场单独排名</p>
    <div class="switches" role="group" aria-label="排行指标">
      <button
        v-for="(name, key) in metrics"
        :key="key"
        :aria-pressed="selection.metric === key"
        @click="change('metric', key)"
      >
        {{ name }}
      </button>
    </div>
    <section class="controls" aria-label="榜单筛选">
      <div class="calendar">
        <div class="interval">
          <button :aria-pressed="!monthly" @click="monthly && switch_period(false)">日榜</button>
          <button :aria-pressed="monthly" @click="!monthly && switch_period(true)">月榜</button>
        </div>
        <input
          :type="monthly ? 'month' : 'date'"
          :aria-label="monthly ? '战斗月份' : '战斗日期'"
          :value="selection.period"
          :max="monthly ? today().slice(0, 7) : today()"
          @change="set_period"
        />
      </div>
      <label v-for="filter in filters" :key="filter.key"
        >{{ filter.label }}
        <select
          :value="selection[filter.key] || ''"
          @change="change(filter.key, ($event.target as HTMLSelectElement).value)"
        >
          <option value="">全部</option>
          <option v-for="(name, key) in filter.choices" :key="key" :value="key">{{ name }}</option>
        </select>
      </label>
      <button
        v-if="filters.some(filter=>selection[filter.key])"
        class="reset"
        @click="
          router.replace({ path: '/rankings', query: { period: selection.period, metric: selection.metric } })
        "
      >
        清除筛选
      </button>
    </section>
    <details>
      <summary>排名规则与隐私</summary>
      <p>
        同一车长可多次上榜。先筛选，再按单场数值从高到低取前 1000
        名，同分时较早的战斗在前。缺少该指标的战斗不参与此榜，零值和负净收益保留。标伤为伤害加协助，经验取结算经验，银币收入为扣费前收入。
      </p>
      <p>
        每个账号的同一场战斗只计一次。所有车辆名称照常显示，仅公开账号展示昵称和主页。数据来自玩家上传，每 5
        分钟归档一次。
      </p>
    </details>
    <div v-if="loading" role="status" class="empty">正在统计战斗…</div>
    <div v-else-if="error" role="alert" class="empty">
      暂时无法读取榜单，请检查日期或稍后重试。<button @click="refresh++">重试</button>
    </div>
    <template v-else-if="board">
      <div class="report">
        <h2><trophy />{{ label }}{{ monthly ? '月榜' : '日榜' }}</h2>
        <p>
          已扫描 {{ board.scanned.toLocaleString('zh-CN') }} 场 · 符合
          {{ board.matched.toLocaleString('zh-CN') }} 场 · 上榜 {{ board.total }} 场
        </p>
      </div>
      <div v-if="!board.items.length" class="empty">
        <template v-if="board.page > 1"><button @click="change('page', '')">返回第一页</button></template>
        <template v-else>暂无符合条件的战斗，请调整日期或筛选条件。</template>
      </div>
      <table v-else :aria-label="label + '排行'">
        <thead>
          <tr>
            <th>排名</th>
            <th>车辆</th>
            <th>车长</th>
            <th>{{ label }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in board.items" :key="item.rank">
            <td>
              <b>{{ item.rank }}</b>
            </td>
            <td>
              {{ item.vehicle ? vehicle_name(item.vehicle) : '未知车辆'
              }}<small v-if="item.vehicle && vehicle_list[item.vehicle]"
                >{{ vehicle_list[item.vehicle][0] }} 级</small
              >
            </td>
            <td>
              <router-link v-if="item.player" :to="'/players/' + item.player.accountId">{{
                item.player.playerName
              }}</router-link>
              <span v-else>匿名</span>
            </td>
            <td>{{ item.score.toLocaleString('zh-CN') }}</td>
          </tr>
        </tbody>
      </table>
      <div v-if="pages > 1" class="pager">
        <button class="secondary" :disabled="board.page <= 1" @click="change('page', String(board.page - 1))">
          <chevron-left />上一页
        </button>
        <select
          aria-label="榜单页码"
          :value="board.page"
          @change="change('page', ($event.target as HTMLSelectElement).value)"
        >
          <option v-for="n in pages" :key="n" :value="n">{{ n }} / {{ pages }}</option>
        </select>
        <button
          class="secondary"
          :disabled="board.page >= pages"
          @click="change('page', String(board.page + 1))"
        >
          下一页<chevron-right />
        </button>
      </div>
      <p v-if="board.updatedAt">最近归档 {{ local_time(Date.parse(board.updatedAt)) }}（北京时间）</p>
    </template>
  </div>
</template>
<style scoped>
.rankings {
  max-width: 1100px;
  margin: auto;
}
.title-line,
.report,
.calendar,
h2 {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.title-line,
.report {
  justify-content: space-between;
}
.report {
  margin-top: 24px;
}
.report svg,
.empty button,
.reset,
td a {
  color: var(--gold);
}
.switches {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  margin-top: 24px;
  gap: 4px;
  padding: 5px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--panel);
}
.switches button {
  justify-content: center;
  border-radius: 6px;
  min-height: 38px;
  font-size: 14px;
}
.switches button[aria-pressed='true'] {
  color: #201b14;
  background: #f6be55;
  font-weight: 700;
}
.controls {
  display: flex;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 12px;
  margin: 18px 0;
}
label,
details,
.reset {
  font-size: 13px;
  color: var(--mute);
}
label {
  flex: 1;
  min-width: 108px;
}
label:last-of-type {
  min-width: 156px;
}
select {
  width: 100%;
  margin-top: 4px;
}
input {
  background: var(--panel);
  color: inherit;
  border-radius: 6px;
  border: 1px solid var(--line);
  height: 38px;
  min-width: 0;
  padding-inline: 8px;
}
.reset {
  height: 38px;
}
.empty {
  padding: 44px 14px;
  text-align: center;
  color: var(--mute);
  background: var(--panel);
  border-radius: 10px;
  margin-top: 16px;
}
table {
  min-width: 0;
  table-layout: fixed;
}
td,
th {
  text-align: left;
  padding: 12px 10px;
  overflow-wrap: anywhere;
}
th:first-child {
  width: 72px;
}
th:last-child,
td:last-child {
  text-align: right;
  width: 20%;
}
th {
  background: var(--panel);
}
td:last-child {
  font-weight: 650;
  font-size: 16px;
}
td span,
small {
  color: var(--mute);
}
small {
  margin-left: 8px;
  white-space: nowrap;
}
tr:hover {
  background: var(--panel);
}
tbody tr:nth-child(-n + 3) b {
  color: var(--gold);
}
.pager select {
  width: auto;
  margin: 0;
}
@media (max-width: 800px) {
  .switches {
    grid-template-columns: repeat(4, 1fr);
  }
  .controls {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .calendar {
    grid-column: 1/-1;
  }
  .calendar input {
    flex: 1;
    width: 0;
  }
  label,
  label:last-of-type {
    min-width: 0;
  }
  .reset {
    height: auto;
    grid-column: 1/-1;
    justify-self: end;
  }
  .pager {
    gap: 6px;
  }
  .pager button {
    padding-inline: 6px;
  }
}
@media (max-width: 540px) {
  th:first-child {
    width: 40px;
  }
  th:last-child,
  td:last-child {
    width: 25%;
  }
  td,
  th {
    padding: 10px 3px;
    font-size: 13px;
  }
  td:last-child {
    font-size: 14px;
  }
  small {
    display: block;
    margin-left: 0;
  }
}
</style>
