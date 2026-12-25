<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { RefreshCw } from 'lucide-vue-next'
import { z } from 'zod'
import { vehicle_name, vehicle_term } from '../domain/catalog'
import { vehicle_list } from '../domain/vehicle-list'
import { local_time } from '../domain/battle'

const interval = z.tuple([z.number().positive(), z.number().positive()]).nullable()
const schema = z.object({
  asOf: z.string().datetime(),
  incomplete: z.boolean().optional(),
  items: z.array(
    z.object({
      vehicle: z.string().regex(/^\d+$/),
      count: z.number().int().positive(),
      ranges: z.tuple([interval, interval, interval]),
    }),
  ),
})
const board = ref<z.infer<typeof schema>>()
const loading = ref(false)
const failed = ref(false)
const search = ref('')
const tier = ref('')
const ring = ref(-1)
const rings = ['一环 65%', '二环 85%', '三环 95%']
const rows = computed(() => {
  const term = vehicle_term(search.value)
  return (board.value?.items ?? []).filter(({ vehicle, ranges }) => {
    const meta = vehicle_list[vehicle]
    return (
      (!tier.value || String(meta?.[0]) === tier.value) &&
      (!term || vehicle_term([vehicle, vehicle_name(vehicle), meta?.[2]].join(' ')).includes(term)) &&
      (ring.value === -1 || ranges[ring.value] != null)
    )
  })
})
let controller: AbortController | undefined
async function refresh() {
  if (loading.value) return
  loading.value = true
  failed.value = false
  board.value = undefined
  controller = new AbortController()
  const timeout = window.setTimeout(() => controller?.abort(), 20000)
  try {
    const response = await fetch('https://wot-api.ly.run/v1/marks', {
      credentials: 'omit',
      signal: controller.signal,
    })
    if (!response.ok) throw Error()
    board.value = schema.parse(await response.json())
  } catch {
    failed.value = true
  } finally {
    window.clearTimeout(timeout)
    loading.value = false
  }
}
onMounted(refresh)
onUnmounted(() => controller?.abort())
</script>
<template>
  <article class="mark-board">
    <div class="heading">
      <div>
        <div class="eyebrow">炮管标记 · 国服公开样本</div>
        <h1>各车标伤 <span>推测值</span></h1>
      </div>
      <button class="secondary" :disabled="loading" @click="refresh">
        <refresh-cw />{{ loading ? '读取中…' : failed ? '重试' : '刷新' }}
      </button>
    </div>
    <section class="panel">
      <h2>一环、二环、三环参考区间</h2>
      <p>
        仅供参考，非官方门槛。按北京时间近 14 个自然日，汇总公开账号所有已归档的 V
        级及以上标准模式战斗，仅计入有有效个人结算的场次。每 5 分钟检查一次归档。
      </p>
      <details>
        <summary>推测值怎么算？</summary>
        <p>
          只使用本人结算中的伤害评级和移动平均伤害。以一环为例，在 62% 至不足 65%
          的样本中取最高移动平均伤害，在 65% 至 68% 中取最低移动平均伤害，两者组成参考区间。
        </p>
        <p>
          二环和三环同样取目标上下各 3
          个百分点。任一侧缺样本或上下界相互矛盾时显示「暂无推测」。样本数为该车有效结算总数。不会上传本地导入的数据。
        </p>
      </details>
      <p role="status" v-if="loading">正在读取公开样本…</p>
      <p role="alert" v-else-if="failed">读取环线推测值失败，请稍后重试。</p>
      <template v-else-if="board">
        <p v-if="board.incomplete" role="status">部分样本尚未汇总，归档服务会自动重试。</p>
        <p>
          归档时间 {{ local_time(Date.parse(board.asOf)) }}（北京时间） · {{ board.items.length }} 辆车有样本
        </p>
        <p v-if="!board.items.length && !board.incomplete">近期暂无符合条件的公开结算，暂时无法推测环线。</p>
        <template v-if="board.items.length">
          <div class="controls">
            <input type="search" v-model="search" placeholder="车名、代号或编号" aria-label="搜索环线车辆" />
            <select v-model="tier" aria-label="车辆等级">
              <option value="">全部等级</option>
              <option v-for="n in 7" :key="n" :value="String(n + 4)">{{ n + 4 }} 级</option>
            </select>
            <select v-model="ring" aria-label="筛选推测值">
              <option :value="-1">全部样本车辆</option>
              <option v-for="(label, i) in rings" :key="label" :value="i">有{{ label }} 推测值</option>
            </select>
          </div>
          <p v-if="!rows.length">没有符合筛选条件的车辆。</p>
          <div v-else class="sheet" tabindex="0">
            <table aria-label="逐车标伤推测值">
              <thead>
                <tr>
                  <th>车辆</th>
                  <th>样本数</th>
                  <th v-for="label in rings" :key="label">{{ label }}<small>推测值</small></th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in rows" :key="row.vehicle">
                  <th>
                    {{ vehicle_name(row.vehicle)
                    }}<small v-if="vehicle_list[row.vehicle]">{{ vehicle_list[row.vehicle][0] }} 级</small>
                  </th>
                  <td>{{ row.count }} 场</td>
                  <td v-for="(range, i) in row.ranges" :key="i" :class="{ estimated: range }">
                    {{ range ? range.join(' – ') : '暂无推测' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </template>
    </section>
  </article>
</template>
<style scoped>
.mark-board {
  min-width: 0;
  font-variant-numeric: tabular-nums;
}
h1 span,
summary,
.estimated {
  color: var(--gold);
}
h1 span {
  font-size: 16px;
  border: 1px solid;
  padding: 3px 8px;
  border-radius: 6px;
  vertical-align: middle;
}
summary {
  cursor: pointer;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 18px 0;
}
.controls input {
  flex: 1 1 190px;
  min-width: 0;
}
.sheet {
  overflow: auto;
}
table {
  width: 100%;
  text-align: right;
  white-space: nowrap;
  border-collapse: collapse;
}
th,
td {
  padding: 12px;
  border-bottom: 1px solid var(--line);
}
th:first-child {
  position: sticky;
  left: 0;
  background: var(--panel);
  text-align: left;
  white-space: normal;
  min-width: 106px;
  max-width: 165px;
  overflow-wrap: anywhere;
}
small {
  display: block;
  color: var(--mute);
  font-weight: 400;
}
.estimated {
  font-weight: 650;
}
@media (max-width: 600px) {
  th,
  td {
    padding: 8px 6px;
    font-size: 13px;
  }
}
</style>
