<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { init, use, type ECharts } from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, DataZoomComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { Report } from '../../domain/battle'
use([LineChart, GridComponent, TooltipComponent, DataZoomComponent, CanvasRenderer])
const props = defineProps<{ days: Report['days']; financial?: boolean }>()
const emit = defineEmits<{ pick: [date: string] }>()
const el = ref<HTMLElement>()
const metric = ref(props.financial ? '每日净收益' : '每日均伤')
const period = ref(0)
const range = ref('')
const dates = computed(() => props.days.map((d) => d.id))
let chart: ECharts
const observer = new ResizeObserver(() => chart?.resize())
const theme = new MutationObserver(() => draw())
function zoom(days: number) {
  const last = dates.value.at(-1)!
  const cutoff = Date.parse(last) - (days - 1) * 86400000
  const start = days ? dates.value.findIndex((d) => Date.parse(d) >= cutoff) : 0
  chart.dispatchAction({ type: 'dataZoom', startValue: start, endValue: dates.value.length - 1 })
  period.value = days
}
function update_range() {
  const opt = chart.getOption().dataZoom as { startValue: number; endValue: number }[]
  const { startValue: start, endValue: end } = opt[0]
  range.value = (dates.value[start] ?? dates.value[0]) + ' 至 ' + (dates.value[end] ?? dates.value.at(-1))
  period.value = -1
}
function draw(reset = false) {
  const style = getComputedStyle(document.documentElement)
  const tone = (key: string) => style.getPropertyValue('--' + key).trim()
  const color = tone('gold'),
    muted = tone('mute')
  const data = props.days.map((d) =>
    metric.value === '每日均伤'
      ? d.damage.value
      : metric.value === '每日净收益'
        ? d.economy.profit.sum
        : metric.value === '每日收入'
          ? d.economy.gross.sum
          : metric.value === '每日支出'
            ? d.economy.cost.sum
            : metric.value === '场均净收益'
              ? d.economy.profit.mean
              : d.economy.profit.rate,
  )
  chart.setOption(
    {
      animation: false,
      grid: { top: 20, left: 12, right: 20, bottom: 62, containLabel: true },
      tooltip: {
        trigger: 'axis',
        renderMode: 'richText',
        confine: true,
        valueFormatter: (v: number | null) =>
          v == null ? '—' : v.toLocaleString('zh-CN', { maximumFractionDigits: 2 }),
      },
      xAxis: {
        type: 'category',
        data: dates.value,
        axisLabel: { color: muted, hideOverlap: true, formatter: (label: string) => label.slice(2) },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: muted },
        splitLine: { lineStyle: { color: tone('line') } },
      },
      dataZoom: [
        {
          type: 'slider',
          height: 24,
          bottom: 8,
          borderColor: tone('line'),
          textStyle: { color: muted },
          brushSelect: true,
          fillerColor: 'rgba(202,146,46,.2)',
          handleStyle: { color },
          showDetail: false,
        },
        { type: 'inside', zoomOnMouseWheel: true, moveOnMouseMove: true },
      ],
      series: [
        {
          type: 'line',
          name: metric.value,
          data,
          itemStyle: { color },
          areaStyle: { opacity: 0.1 },
          symbolSize: 6,
        },
      ],
    },
    { notMerge: reset },
  )
  if (reset) {
    update_range()
    period.value = 0
  }
}
onMounted(() => {
  chart = init(el.value!)
  chart.on('datazoom', update_range)
  chart.getZr().on('click', (e) => {
    const point = [e.offsetX, e.offsetY]
    if (!chart.containPixel({ gridIndex: 0 }, point)) return
    const index = chart.convertFromPixel({ xAxisIndex: 0 }, e.offsetX) as unknown as number
    if (dates.value[index]) emit('pick', dates.value[index])
  })
  observer.observe(el.value!)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  draw(true)
})
watch(
  () => props.days,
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
    <select v-model="metric" aria-label="趋势指标">
      <option>每日均伤</option>
      <option>每日净收益</option>
      <option>每日收入</option>
      <option>每日支出</option>
      <option>场均净收益</option>
      <option>每点标伤净收益</option>
    </select>
    <div class="interval">
      <button v-for="n in [7, 30, 90, 0]" :key="n" :aria-pressed="period === n" @click="zoom(n)">
        {{ n ? '近 ' + n + ' 天' : '全部' }}
      </button>
    </div>
  </div>
  <p class="chart-range">{{ range }} · 仅显示有战斗的日期</p>
  <div ref="el" style="height: 285px"></div>
  <p>拖动底部滑块、滚轮或双指缩放，点击图中日期查看战斗。缩放只影响图表。</p>
</template>
