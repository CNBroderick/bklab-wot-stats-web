<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { init, use, type ECharts } from 'echarts/core'
import { LineChart, BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, DataZoomComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { local_time, signed, type Report } from '../../domain/battle'
use([LineChart, BarChart, GridComponent, TooltipComponent, DataZoomComponent, CanvasRenderer])
const props = defineProps<{ samples: Report['ratings'] }>()
const el = ref<HTMLElement>()
const metric = ref<'pr' | 'wtr'>(props.samples.some((s) => s.wtr != null) ? 'wtr' : 'pr')
const scores = computed(() => props.samples.filter((s) => s[metric.value] != null))
const last = computed(() => scores.value.at(-1))
const delta = computed(() => (metric.value === 'pr' ? 'pr_delta' : 'wtr_delta'))
let chart: ECharts
const observer = new ResizeObserver(() => chart?.resize())
const theme = new MutationObserver(() => draw())
function draw(reset = false) {
  const style = getComputedStyle(document.documentElement)
  const tone = (key: string) => style.getPropertyValue('--' + key).trim()
  const color = tone('mute'),
    gold = tone('gold')
  const data = props.samples
  const key = metric.value
  const change = delta.value
  const name = key.toUpperCase()
  const bright = document.documentElement.dataset.theme === 'light'
  chart.setOption(
    {
      animation: false,
      grid: { top: 24, bottom: 60, left: 6, right: 6, containLabel: true },
      tooltip: {
        trigger: 'axis',
        confine: true,
        renderMode: 'richText',
        formatter: (items: { dataIndex: number }[]) => {
          const s = data[items[0].dataIndex]
          return [
            local_time(s.captured),
            name + '  ' + (s[key] ?? '—'),
            '单场涨跌  ' + signed(s[change]),
            s.rating_scope === 'batch' ? '多场共用快照' : '',
          ]
            .filter(Boolean)
            .join('\n')
        },
      },
      xAxis: {
        type: 'category',
        data: data.map((s) => local_time(s.captured)),
        axisLabel: { color, hideOverlap: true, formatter: (v: string) => v.slice(5, 16) },
      },
      yAxis: [
        {
          type: 'value',
          scale: true,
          minInterval: 1,
          axisLabel: { color: gold },
          splitLine: { lineStyle: { color: tone('line') } },
        },
        {
          type: 'value',
          minInterval: 1,
          axisLabel: { color, formatter: signed },
          splitLine: { show: false },
        },
      ],
      dataZoom: [
        {
          type: 'slider',
          height: 23,
          bottom: 7,
          showDetail: false,
          borderColor: tone('line'),
          handleStyle: { color: gold },
          fillerColor: 'rgba(202,146,46,.2)',
          ...(reset ? { startValue: Math.max(0, data.length - 60), endValue: data.length - 1 } : {}),
        },
        { type: 'inside' },
      ],
      series: [
        { type: 'line', name, data: data.map((s) => s[key]), symbolSize: 6, itemStyle: { color: gold } },
        {
          type: 'bar',
          name: '单场涨跌',
          yAxisIndex: 1,
          barMaxWidth: 16,
          data: data.map((s) => s[change]),
          itemStyle: {
            opacity: 0.65,
            color: ({ value }: { value: number }) =>
              value < 0 ? (bright ? '#bc3838' : '#ff8585') : bright ? '#087765' : '#52cfaa',
          },
        },
      ],
    },
    { notMerge: reset },
  )
}
onMounted(() => {
  chart = init(el.value!)
  observer.observe(el.value!)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  draw(true)
})
watch(
  () => props.samples,
  () => draw(true),
)
watch(metric, () => draw())
onBeforeUnmount(() => {
  theme.disconnect()
  observer.disconnect()
  chart?.dispose()
})
</script>
<template>
  <div class="row-title chart-tools">
    <h2>评级变化</h2>
    <select v-model="metric" aria-label="评级指标">
      <option value="wtr">WTR</option>
      <option value="pr">PR</option>
    </select>
  </div>
  <p v-if="last" class="rating-last">
    最近一次 {{ metric.toUpperCase() }} <b>{{ last[metric] }}</b> · 单场涨跌 {{ signed(last[delta]) }} ·
    {{ scores.length }} 份快照
  </p>
  <p v-else>当前范围未采集到 {{ metric.toUpperCase() }}，可切换评级指标。</p>
  <div ref="el" :style="{ height: last ? '285px' : '1px', overflow: 'hidden' }"></div>
  <p v-if="last">
    金线为账号评级（左轴），柱形为单场涨跌（右轴）。拖动滑块缩放。多场共用的快照仅显示一次，无法确认的涨跌显示为
    —。
  </p>
</template>
<style scoped>
.rating-last b {
  color: var(--gold);
  font-size: 1.2em;
}
</style>
