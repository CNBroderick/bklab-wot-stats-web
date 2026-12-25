<script setup lang="ts">
import { computed } from 'vue'
import type { Report } from '../../domain/battle'
import { tier_label, role_name, type VehicleInfo } from '../../domain/catalog'
const props = defineProps<{
  report: Report
  meta: Record<string, VehicleInfo>
  overview: boolean
}>()
defineEmits<{ pick: [key: string, id: string] }>()
const columns = [
  ['damage', '均伤'],
  ['assist', '场均协助'],
  ['points', '场均标伤'],
  ['kills', '场均击杀'],
  ['blocked', '场均阻挡'],
  ['xp', '平均经验'],
  ['survived', '存活率'],
] as const
const pct = (v: number | null) => (v == null ? '—' : (v * 100).toFixed(2) + '%')
const groups = computed(() =>
  (['tier', 'role'] as const).map((key) => {
    const totals = new Map<string, { id: string; count: number; wins: number }>()
    for (const v of props.report.vehicles) {
      const id = props.meta[v.id]?.[key] ?? 'unknown'
      const item = totals.get(id) ?? { id, count: 0, wins: 0 }
      item.count += v.count
      item.wins += v.wins
      totals.set(id, item)
    }
    const rows = [...totals.values()].sort((a, b) =>
      key === 'tier' ? (Number(b.id) || 0) - (Number(a.id) || 0) : b.count - a.count,
    )
    return { key, rows, peak: Math.max(1, ...rows.map((v) => v.count)) }
  }),
)
</script>
<template>
  <section v-if="overview" class="panel">
    <h2>近期表现对比</h2>
    <p>截至 {{ report.latest }} · 按筛选后的北京时间自然日统计，场次不足的窗口省略。各项均值只计有效记录。</p>
    <div class="scroll" tabindex="0" aria-label="近期表现对比表">
      <table>
        <thead>
          <tr>
            <th>范围</th>
            <th>场次</th>
            <th>胜率</th>
            <th v-for="[key, label] in columns" :key="key">{{ label }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in [{ label: '全部筛选', ...report.stats }, ...report.periods]" :key="row.label">
            <th>{{ row.label }}</th>
            <td>{{ row.count }}</td>
            <td
              :class="{
                win: (row.rate ?? 0) > (report.stats.rate ?? 0),
                loss: (row.rate ?? 0) < (report.stats.rate ?? 0),
              }"
            >
              {{ pct(row.rate) }}
            </td>
            <td v-for="[key] in columns" :key="key">
              {{
                key === 'survived'
                  ? pct(row[key].value)
                  : (row[key].value?.toLocaleString('zh-CN', {
                      maximumFractionDigits: 2,
                    }) ?? '—')
              }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
  <div class="split">
    <section class="panel" v-for="group in groups" :key="group.key">
      <h2>
        {{ group.key === 'tier' ? '车辆等级' : '战场角色' }}
        <small>场次 / 胜率</small>
      </h2>
      <button v-for="item in group.rows" :key="item.id" @click="$emit('pick', group.key, item.id)">
        <span>{{ group.key === 'tier' ? tier_label(item.id) : role_name(item.id) }}</span>
        <span class="track"><i :style="{ width: (item.count / group.peak) * 100 + '%' }"></i></span>
        <span>{{ item.count }} 场</span><strong>{{ pct(item.wins / item.count) }}</strong>
      </button>
    </section>
  </div>
</template>
<style scoped>
.scroll {
  overflow: auto;
}
table {
  width: 100%;
  white-space: nowrap;
  text-align: right;
  font-size: 14px;
  border-collapse: collapse;
}
th,
td {
  padding: 9px 12px;
  border-bottom: 1px solid var(--line);
}
th:first-child {
  position: sticky;
  left: 0;
  text-align: left;
  background: var(--panel);
}
thead,
small {
  color: var(--mute);
}
tbody tr:first-child,
strong {
  color: var(--gold);
}
tr:hover,
button:hover {
  background: var(--bg);
}
.split {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
button {
  display: grid;
  align-items: center;
  grid-template-columns: minmax(68px, 1fr) minmax(0, 1.4fr) auto max-content;
  width: 100%;
  text-align: right;
  gap: 10px;
  padding: 7px 0;
  font-size: 14px;
}
button strong {
  white-space: nowrap;
  font-size: 14px;
  margin: 0;
}
button span:first-child {
  text-align: left;
}
.track,
i {
  display: block;
  background: var(--line);
  height: 8px;
  border-radius: 4px;
}
i {
  background: var(--gold);
}
section:nth-child(2) i {
  background: #529dcf;
}
@media (max-width: 1100px) {
  .split {
    display: block;
  }
}
</style>
