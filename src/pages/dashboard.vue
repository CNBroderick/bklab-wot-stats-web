<script setup lang="ts">
import { map_name } from '../domain/map-names'
import { mode_name, role_name, kinds, tier_label, vehicle_name } from '../domain/catalog'
import vehicle_picker from '../shared/ui/vehicle-picker.vue'
import battle_json from '../shared/ui/battle-json.vue'

import { computed, ref, watch } from 'vue'
import player_detail from '../shared/ui/player-detail.vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, ChevronRight, RotateCcw, ArrowRight } from 'lucide-vue-next'
import { use_stats } from '../app/store'
import { local_time } from '../domain/battle'
import { signed } from '../domain/battle'
import performance_panel from '../shared/ui/performance-panel.vue'
import rating_chart from '../shared/ui/rating-chart.vue'
import trend_chart from '../shared/ui/trend-chart.vue'
const store = use_stats(),
  route = useRoute(),
  router = useRouter()
const a = computed(() => store.account!),
  r = computed(() => store.report),
  d = computed(() => store.detail)
const titles: Record<string, string> = {
  '/overview': '战绩总览',
  '/maps': '地图统计',
  '/vehicles': '车辆库',
  '/economy': '银币收益分析',
  '/records': '战斗记录',
}
const labels = { win: '胜利', loss: '战败', draw: '平局' }
const f = computed(() => route.query)
const overview = computed(() => route.path === '/overview')
const vehicles = computed(() => route.path === '/vehicles')
const fmt = (v: number | null | undefined) =>
  v == null ? '—' : v.toLocaleString('zh-CN', { maximumFractionDigits: 2 })
const pct = (v: number | null) => (v == null ? '—' : (v * 100).toFixed(2) + '%')
const money_class = (value: number | null) => (value == null || value === 0 ? '' : value > 0 ? 'win' : 'loss')
const economy = computed(() => r.value!.stats.economy)
const financial = computed(() => route.path === '/economy')
const ranking_options = [
  '场均净收益',
  '总净收益',
  '场均收入',
  '每点标伤净收益',
  '每点标伤收入',
  '盈利场次占比',
]
const rank_index = computed(() => Math.max(0, ranking_options.indexOf(String(f.value.rank))))
const ranking = computed(() =>
  (r.value?.vehicles ?? [])
    .flatMap((v) => {
      const { gross, profit, profitable, cost } = v.economy
      const ratio = profit.n ? (100 * profitable) / profit.n : null
      const i = rank_index.value
      const value = [profit.mean, profit.sum, gross.mean, profit.rate, gross.rate, ratio][i]
      const count = [profit.n, profit.n, gross.n, profit.paired, gross.paired, profit.n][i]
      if (value == null || count < Number(f.value.minimum || 1)) return []
      return [{ id: v.id, value, count, ratio, cost: cost.mean, net: profit.mean }]
    })
    .sort((a, b) => b.value - a.value || b.count - a.count || a.id.localeCompare(b.id)),
)
const peak = computed(() => ranking.value.reduce((n, v) => Math.max(n, Math.abs(v.value)), 1))
const vehicle = (id: string) => a.value.catalog[id] ?? a.value.names[id] ?? vehicle_name(id)
const tiers = computed(() =>
  [...new Set(Object.values(a.value.meta).map((v) => v.tier))].sort(
    (l, r) => (Number(r) || 0) - (Number(l) || 0),
  ),
)
const roles = computed(() =>
  [...new Set(Object.values(a.value.meta).map((v) => v.role))].sort((l, r) =>
    role_name(l).localeCompare(role_name(r), 'zh-CN'),
  ),
)
const vehicle_choices = computed(() =>
  Object.entries(a.value.names)
    .filter(([id]) => {
      const meta = a.value.meta[id]
      return (
        (!f.value.tier || meta.tier === f.value.tier) &&
        (!f.value.kind || meta.kind === f.value.kind) &&
        (!f.value.role || meta.role === f.value.role)
      )
    })
    .map(([id, name]) => ({ id, name, ...a.value.meta[id] }))
    .sort((l, r) => l.name.localeCompare(r.name, 'zh-CN', { numeric: true })),
)
function set_vehicle(id: string, term: string) {
  router.replace({
    query: {
      ...f.value,
      vehicle: id || undefined,
      vehicle_q: term || undefined,
      page: undefined,
    },
  })
}
function set_wtr(event: Event) {
  const input = event.target as HTMLInputElement
  if (!input.reportValidity()) {
    input.value = String(a.value.manual_wtr ?? '')
    return
  }
  a.value.manual_wtr = input.value ? input.valueAsNumber : null
}
const vehicle_metrics = [
  ['damage', '平均伤害'],
  ['assist', '平均协助'],
  ['points', '平均标伤'],
] as const
function change(key: string, e: Event) {
  router.replace({
    query: {
      ...f.value,
      ...(['kind', 'role', 'tier'].includes(key) ? { vehicle: undefined } : {}),
      [key]: (e.target as HTMLInputElement).value || undefined,
      page: undefined,
    },
  })
}
function browse(key: string, value: string) {
  router.push({
    path: '/records',
    query: {
      ...f.value,
      page: undefined,
      ...(key === 'vehicle' ? { vehicle_q: undefined } : {}),
      ...(key === 'date' ? { start: value, end: value } : { [key]: value || undefined }),
    },
  })
}
function open(id: string) {
  router.push({
    path: '/battle/' + id,
    query: { ...f.value, from: route.path },
  })
}
function back() {
  if (history.state?.back) router.back()
  else router.replace({ path: '/records', query: f.value })
}
const metrics = [
  ['damage', '均伤'],
  ['assist', '场均协助'],
  ['blocked', '场均阻挡'],
  ['kills', '场均击杀'],
  ['xp', '平均经验'],
  ['survived', '存活率'],
] as const
const detail_fields = [
  ['damage', '伤害'],
  ['assist', '协助'],
  ['blocked', '阻挡'],
  ['kills', '击杀'],
  ['xp', '经验'],
  ['credits', '收入'],
  ['expense', '支出'],
  ['net', '净银币'],
  ['points', '标伤'],
  ['gross_rate', '收入 / 标伤'],
  ['net_rate', '净收益 / 标伤'],
] as const
const teams = computed(() => {
  const rows = d.value?.players ?? []
  const own = rows.find((p) => p.id === a.value.key.split('/')[1])?.team
  return [...new Set(rows.map((p) => p.team))].sort().map((key) => ({
    name: own && own !== '?' && key !== '?' ? (key === own ? '我方' : '对方') : '队伍 ' + key,
    rows: rows.filter((p) => p.team === key),
  }))
})
const selected_id = ref('')
const selected_player = computed(() => d.value?.players.find((p) => p.id === selected_id.value))
const selected_team = computed(
  () => teams.value.find((t) => t.rows.some((p) => p.id === selected_id.value))?.name ?? '',
)
watch(d, () => {
  selected_id.value = ''
})
</script>
<template>
  <div class="heading">
    <div>
      <div class="eyebrow">
        {{ store.demo ? '示例数据 · ' : '' }}{{ a.name || '本地账号' }} ·
        {{ a.key }}
      </div>
      <h1>{{ titles[route.path] || '单场结算' }}</h1>
    </div>
    <button v-if="route.params.id" class="secondary" @click="back"><arrow-left />返回</button>
    <div v-else class="coverage">
      已采集 {{ fmt(a.count) }} 场 <br /><span>{{ a.first || '暂无流水' }}</span>
      <span v-if="a.last">至 {{ a.last }}</span>
    </div>
  </div>
  <details v-if="store.info && (store.info.bad || store.info.duplicates)" class="notice">
    <summary>导入报告 · 去重 {{ store.info.duplicates }} 条 · 异常 {{ store.info.bad }} 条</summary>
    <p v-for="(msg, i) in store.info.errors" :key="i">{{ msg }}</p>
  </details>
  <template v-if="route.params.id">
    <template v-if="d">
      <section class="panel">
        <h2>
          <span :class="d.row.result">{{ labels[d.row.result] }}</span
          >　{{ vehicle(d.row.vehicle) }}
        </h2>
        <component v-if="d.raw_text" :is="battle_json" :raw_text="d.raw_text" :battle_id="d.row.id" />
        <p>
          {{ local_time(d.row.time) }} · {{ map_name(d.row.map) }}
          <small v-if="d.row.arena_type_id">（原始 ID {{ d.row.arena_type_id }}）</small>
          · {{ mode_name(d.row.mode) }} ·
          {{ d.row.source || '来源未知' }}
        </p>
        <div class="summary">
          <div>
            PR<strong>{{ d.row.pr ?? '—' }}（{{ signed(d.row.pr_delta) }}）</strong>
          </div>
          <div>
            WTR<strong>{{ d.row.wtr ?? '—' }}（{{ signed(d.row.wtr_delta) }}）</strong>
          </div>
          <div v-for="[key, label] in detail_fields" :key="key">
            {{ label }}<strong>{{ fmt(d.row[key]) }}</strong>
          </div>
        </div>
        <p
          v-if="
            d.row.net != null &&
            d.row.credits != null &&
            d.row.expense != null &&
            d.row.credits - d.row.expense !== d.row.net
          "
        >
          收入减支出与结算净额不一致，已保留原始值。
        </p>
        <p v-if="d.row.rating_scope === 'batch'">多场共用同一份账号快照，无法拆分单场涨跌。</p>
        <p v-else-if="d.row.rating_scope === 'snapshot'">仅有账号快照，无法确认单场涨跌。</p>
        <p v-if="d.notice">{{ d.notice }}</p>
      </section>
      <section class="panel" v-for="team in teams" :key="team.name">
        <h2>{{ team.name }} · {{ team.rows.length }} 人</h2>
        <p>点击玩家行查看字段明细和原始 JSON。</p>
        <div class="scroll">
          <table>
            <thead>
              <tr>
                <th>玩家</th>
                <th>车辆</th>
                <th>伤害 ↓</th>
                <th>协助</th>
                <th>击杀</th>
                <th>经验</th>
                <th>存活</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="p in team.rows"
                :key="p.id"
                class="player-row"
                :class="{ self: p.id === a.key.split('/')[1] }"
                @click="selected_id = p.id"
              >
                <td>
                  <button
                    aria-haspopup="dialog"
                    :aria-label="'查看玩家详情 ' + p.name"
                    @click.stop="selected_id = p.id"
                  >
                    <chevron-right />{{ p.name }}
                  </button>
                </td>
                <td>{{ p.vehicle.split(' / ').map(vehicle).join(' / ') }}</td>
                <td>{{ fmt(p.damage) }}</td>
                <td>{{ fmt(p.assist) }}</td>
                <td>{{ fmt(p.kills) }}</td>
                <td>{{ fmt(p.xp) }}</td>
                <td>{{ p.alive == null ? '—' : p.alive ? '是' : '否' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      <component
        v-if="selected_player"
        :is="player_detail"
        :player="selected_player"
        :own="selected_player.id === a.key.split('/')[1]"
        :team_name="selected_team"
        :vehicle_name="selected_player.vehicle.split(' / ').map(vehicle).join(' / ')"
        @close="selected_id = ''"
      /> </template
  ></template>
  <template v-else-if="r">
    <section class="filters">
      <label>开始日期<input type="date" :value="f.start || ''" @change="change('start', $event)" /></label>
      <label>结束日期<input type="date" :value="f.end || ''" @change="change('end', $event)" /></label>
      <label
        >模式<select :value="f.mode || ''" @change="change('mode', $event)">
          <option value="">全部模式</option>
          <option v-for="v in a.modes" :key="v" :value="v">
            {{ mode_name(v) }}
          </option>
        </select></label
      >
      <label
        >车辆角色<select :value="f.role || ''" @change="change('role', $event)">
          <option value="">全部角色</option>
          <option v-for="role in roles" :key="role" :value="role">
            {{ role_name(role) }}
          </option>
        </select></label
      >
      <label
        >车辆类型<select :value="f.kind || ''" @change="change('kind', $event)">
          <option value="">全部类型</option>
          <option v-for="(name, id) in kinds" :key="id" :value="id">
            {{ name }}
          </option>
        </select></label
      >
      <label
        >车辆等级<select :value="f.tier || ''" @change="change('tier', $event)">
          <option value="">全部等级</option>
          <option v-for="tier in tiers" :key="tier" :value="tier">
            {{ tier_label(tier) }}
          </option>
        </select></label
      >
      <component
        :is="vehicle_picker"
        :choices="vehicle_choices"
        :selected="String(f.vehicle || '')"
        :term="String(f.vehicle_q || '')"
        @pick="set_vehicle"
      />
      <label
        >结果<select :value="f.result || ''" @change="change('result', $event)">
          <option value="">全部结果</option>
          <option v-for="(name, id) in labels" :key="id" :value="id">
            {{ name }}
          </option>
        </select></label
      >
      <label
        >银币<select :value="f.income || ''" @change="change('income', $event)">
          <option value="">全部收支</option>
          <option value="profit">盈利</option>
          <option value="loss">亏损</option>
          <option value="zero">收支持平</option>
          <option value="mismatch">净额差异</option>
        </select></label
      >
      <label
        >地图<select aria-label="筛选地图" :value="f.map || ''" @change="change('map', $event)">
          <option value="">全部地图</option>
          <option v-for="id in a.maps" :key="id" :value="id">
            {{ map_name(id) }}{{ id !== 'unknown' ? ' · ' + id : '' }}
          </option>
        </select></label
      >
      <button class="secondary" @click="router.replace({ query: {} })"><rotate-ccw />重置</button>
    </section>
    <p v-if="!roles.some((v) => v !== 'unknown')">
      {{ store.cloud_id ? '勾选「完整车辆档案」' : '导入 dossier_full.json' }}
      可补充车辆角色、等级和类型。未确认的车辆单独列为未知。
    </p>
    <section v-if="overview" class="panel career">
      <h3>生涯档案</h3>
      <template v-if="a.career.count != null"
        ><span
          >场次 <b>{{ fmt(a.career.count) }}</b></span
        ><span
          >胜率
          <b>{{
            pct(a.career.count && a.career.wins != null ? a.career.wins / a.career.count : null)
          }}</b></span
        ><span
          >均伤
          <b>{{
            fmt(a.career.count && a.career.damage != null ? a.career.damage / a.career.count : null)
          }}</b></span
        ><span
          >PR <b>{{ fmt(a.career.rating) }}</b></span
        ></template
      ><span v-else>未导入生涯汇总</span>
      <span v-if="a.career.wtr != null"
        >WTR <b>{{ fmt(a.career.wtr) }}</b></span
      >
      <label v-else class="wtr" title="导出档案不含当前 WTR，可在本次导入期间手动填写。"
        >WTR
        <input
          type="number"
          min="1"
          step="1"
          inputmode="numeric"
          placeholder="未采集"
          aria-label="手动填写 WTR"
          :key="a.key"
          :value="a.manual_wtr ?? ''"
          @change="set_wtr"
        />
        <small>{{ a.manual_wtr ? '手动 · 本次有效' : '可手填' }}</small></label
      >
    </section>
    <section class="panel" v-if="!r.stats.count">
      <template v-if="store.cloud_id && !a.count">
        <h2>暂未读取到云端战斗记录</h2>
        <p>生涯档案和单场流水分别同步。可以先从「本地导入」打开账号文件夹查看战绩。</p>
      </template>
      <template v-else>
        <h2>没有匹配的战斗</h2>
        <p>请调整筛选条件或导入月度 JSONL 文件。</p>
      </template>
    </section>
    <template v-else>
      <section v-if="overview" class="panel">
        <h2>采集战绩 <small v-if="r.stats.count < 20">样本较少</small></h2>
        <div class="summary">
          <div>
            场次<strong>{{ fmt(r.stats.count) }}</strong>
          </div>
          <div>
            胜率<strong class="win">{{ pct(r.stats.rate) }}</strong>
          </div>
          <div v-for="[key, title] in metrics" :key="key">
            {{ title
            }}<strong>{{ key === 'survived' ? pct(r.stats[key].value) : fmt(r.stats[key].value) }}</strong
            ><small v-if="r.stats[key].n !== r.stats.count">有效 {{ r.stats[key].n }} 场</small>
          </div>
        </div>
        <div class="bar">
          <i
            v-for="key in ['wins', 'draws', 'losses'] as const"
            :key="key"
            :style="{ flex: r.stats[key] }"
          ></i>
        </div>
        <p>{{ r.stats.wins }} 胜　{{ r.stats.draws }} 平　{{ r.stats.losses }} 负</p>
      </section>
      <component :is="performance_panel"
        v-if="overview || vehicles"
        :report="r"
        :meta="a.meta"
        :overview="overview"
        @pick="browse"
      />
      <section class="panel marks" v-if="vehicles">
        <div class="row-title">
          <h2>炮管标记 · 个人标伤推测值</h2>
          <button
            v-if="!store.cloud_id && !store.marks"
            class="secondary"
            :disabled="store.scanning"
            @click="store.scan_marks"
          >
            {{ store.scanning ? '正在读取…' : '分析本地结算' }}
          </button>
        </div>
        <p v-if="store.cloud_id">请在本地导入包含 raw 单场结算的账号目录进行估算。</p>
        <p>
          截至 {{ a.last }} 的 14
          个自然日，按当前账号全部标准模式结算取样。筛选仅影响展示车辆。用目标评级上下各 3
          个百分点内的个人移动平均伤害夹出参考范围，非国服官方门槛。
        </p>
        <p v-if="store.marks && !Object.keys(store.marks).length">
          没有可用的伤害评级和移动平均伤害，请检查是否导入了对应的单场结算。
        </p>
        <div v-else-if="store.marks" style="overflow: auto">
          <table style="width: 100%; white-space: nowrap; text-align: left">
            <thead>
              <tr>
                <th>车辆</th>
                <th>样本</th>
                <th>最近评级</th>
                <th>移动平均伤害</th>
                <th>一环 65%</th>
                <th>二环 85%</th>
                <th>三环 95%</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="v in r.vehicles.filter((v) => store.marks?.[v.id])" :key="v.id">
                <th>{{ vehicle(v.id) }}</th>
                <td>{{ store.marks[v.id].count }}</td>
                <td>{{ store.marks[v.id].latest.rating }}%</td>
                <td>{{ fmt(store.marks[v.id].latest.damage) }}</td>
                <td v-for="(range, index) in store.marks[v.id].ranges" :key="index">
                  {{ range }}
                </td>
              </tr>
            </tbody>
          </table>
          <p>仅列出有样本的车辆。目标两侧缺记录或数据相互矛盾时不估算。</p>
        </div>
      </section>
      <section class="panel ledger">
        <div class="row-title">
          <h2>银币收支</h2>
          <small>已筛选 {{ fmt(r.stats.count) }} 场</small>
        </div>
        <div class="summary">
          <div>
            总收入<strong>{{ fmt(economy.gross.sum) }}</strong
            ><small>{{ fmt(economy.gross.n) }} 场有效</small>
          </div>
          <div>
            总支出<strong>{{ fmt(economy.cost.sum) }}</strong
            ><small>{{ fmt(economy.cost.n) }} 场有效</small>
          </div>
          <div>
            净收益<strong :class="money_class(economy.profit.sum)">{{ fmt(economy.profit.sum) }}</strong
            ><small>{{ fmt(economy.profit.n) }} 场有效</small>
          </div>
          <div>
            场均净收益<strong :class="money_class(economy.profit.mean)">{{ fmt(economy.profit.mean) }}</strong
            ><small>场均收入 {{ fmt(economy.gross.mean) }}</small>
          </div>
          <div>
            每点标伤收入<strong>{{ fmt(economy.gross.rate) }}</strong
            ><small>{{ fmt(economy.gross.paired) }} 场有效</small>
          </div>
          <div>
            每点标伤净收益<strong :class="money_class(economy.profit.rate)">{{
              fmt(economy.profit.rate)
            }}</strong
            ><small>{{ fmt(economy.profit.paired) }} 场有效</small>
          </div>
        </div>
        <p v-if="financial">
          盈利场次占比
          <b class="win">{{ pct(economy.profit.n ? economy.profitable / economy.profit.n : null) }}</b
          >　盈利 {{ economy.profitable }} 场 · 亏损 {{ economy.losing }} 场 · 持平
          {{ economy.profit.n - economy.profitable - economy.losing }} 场 · 缺少净收益
          {{ r.stats.count - economy.profit.n }} 场
        </p>
        <details>
          <summary>标伤 = 伤害 + 协助 · 查看计算口径</summary>
          <p>
            分别用收入、净收益合计除以对应的总标伤。只计算银币、伤害和协助齐全的场次。零标伤场次的银币仍计入总账，分母为零时显示「—」。这是整场收益的折算值。
          </p>
          <p>
            净收益对应 {{ fmt(economy.profit.points) }} 点标伤 · 零标伤
            {{ economy.zero }} 场。净额以插件记录为准。
          </p>
        </details>
        <p v-if="economy.discrepancies" class="mismatch">
          {{ economy.discrepancies }} 场收入减支出与净额不符，已在流水中标记。
          <router-link
            v-if="f.income !== 'mismatch' || route.path !== '/records'"
            :to="{
              path: '/records',
              query: { ...f, income: 'mismatch', page: undefined },
            }"
            style="text-decoration: underline"
            >查看差异场次</router-link
          >
        </p>
      </section>
      <section v-if="overview || financial" class="panel">
        <h2 v-if="financial">每日收支趋势</h2>
        <component
          :is="trend_chart"
          :key="route.path"
          :financial="financial"
          :days="r.days"
          @pick="browse('date', $event)"
        />
      </section>
      <section v-if="overview" class="panel">
        <component v-if="r.ratings.length" :is="rating_chart" :samples="r.ratings" />
        <template v-else
          ><h2>评级变化</h2>
          <p>
            当前范围暂无 PR 或 WTR 快照。请导入新版插件战后生成的月度流水，历史录像无法还原当时的评级。
          </p></template
        >
      </section>
      <section class="panel" v-if="financial">
        <div class="row-title" style="flex-wrap: wrap">
          <h2>车辆收益排行 · {{ ranking.length }} 辆</h2>
          <select aria-label="收益指标" :value="ranking_options[rank_index]" @change="change('rank', $event)">
            <option v-for="label in ranking_options" :key="label">
              {{ label }}
            </option>
          </select>
          <select aria-label="最低有效场次" :value="f.minimum || 1" @change="change('minimum', $event)">
            <option v-for="n in [1, 5, 10, 20, 50, 100]" :key="n" :value="n">至少 {{ n }} 场</option>
          </select>
        </div>
        <p>按有效样本由高到低排列，条形长度表示指标的绝对值。点击车辆查看流水。</p>
        <p v-if="!ranking.length">没有满足条件的车辆，请降低最低有效场次或调整筛选。</p>
        <button v-for="(v, i) in ranking" :key="v.id" class="income-row" @click="browse('vehicle', v.id)">
          <b>{{ i + 1 }}</b
          ><span
            >{{ vehicle(v.id)
            }}<small
              >{{ v.count }} 场有效 · 盈利 {{ pct(v.ratio == null ? null : v.ratio / 100) }}</small
            ></span
          >
          <span class="meter"
            ><i :class="money_class(v.value)" :style="{ width: (Math.abs(v.value) * 100) / peak + '%' }"></i
          ></span>
          <strong :class="money_class(v.value)">{{ fmt(v.value) }}{{ rank_index === 5 ? '%' : '' }}</strong>
          <small>场均支出 {{ fmt(v.cost) }}<br />场均净收益 {{ fmt(v.net) }}</small
          ><chevron-right />
        </button>
      </section>
      <section class="panel" v-else-if="route.path === '/maps'">
        <div class="row-title">
          <h2>地图表现 · {{ r.maps.length }} 张</h2>
          <select aria-label="地图排序" :value="f.map_order || ''" @change="change('map_order', $event)">
            <option value="">场次最多</option>
            <option value="rate">胜率最高</option>
            <option value="low_rate">胜率最低</option>
            <option value="damage">平均伤害最高</option>
            <option value="assist">平均协助最高</option>
            <option value="points">平均标伤最高</option>
            <option value="survived">存活率最高</option>
            <option value="mean">场均净收益最高</option>
            <option value="net">总净收益最高</option>
          </select>
        </div>
        <p>点击地图查看战斗。相同地图的不同玩法合并统计，少于 20 场会标记样本少。</p>
        <div class="map-head">
          <span>地图</span><span>场次</span><span>胜 / 平 / 负</span><span>胜率</span><span>平均伤害</span
          ><span>平均协助</span><span>平均标伤</span><span>存活率</span><span>场均净收益</span
          ><span>总净收益</span>
        </div>
        <button v-for="m in r.maps" :key="m.id" class="map-row" @click="browse('map', m.id)">
          <b
            >{{ map_name(m.id) }}<small v-if="m.id !== 'unknown'">#{{ m.id }}</small></b
          >
          <span>{{ m.count }} 场<small v-if="m.count < 20">样本少</small></span>
          <span data-label="胜 / 平 / 负">{{ m.wins }} / {{ m.draws }} / {{ m.losses }}</span>
          <span data-label="胜率">{{ pct(m.rate) }}<i :style="{ width: pct(m.rate) }"></i></span>
          <span v-for="[key, label] in vehicle_metrics" :key="key" :data-label="label"
            >{{ fmt(m[key].value) }}<small v-if="m[key].n !== m.count">{{ m[key].n }} 场</small></span
          >
          <span data-label="存活率">{{ pct(m.survived.value) }}</span>
          <span data-label="场均净收益" :class="money_class(m.economy.profit.mean)">{{
            fmt(m.economy.profit.mean)
          }}</span>
          <span data-label="总净收益" :class="money_class(m.net.value)">{{ fmt(m.net.value) }}</span
          ><chevron-right />
        </button>
      </section>
      <section class="panel" v-else-if="vehicles">
        <div class="row-title">
          <h2>按车辆统计 · {{ r.vehicles.length }} 辆</h2>
          <select aria-label="车辆排序" :value="f.order || ''" @change="change('order', $event)">
            <option value="">场次优先</option>
            <option value="damage">平均伤害最高</option>
            <option value="assist">平均协助最高</option>
            <option value="points">平均标伤最高</option>
            <option value="kills">场均击杀最高</option>
            <option value="xp">平均经验最高</option>
            <option value="rate">胜率优先</option>
            <option value="mean">场均净收益最高</option>
            <option value="net">总净收益最高</option>
            <option value="credits">场均收入最高</option>
            <option value="net_rate">每点净收益最高</option>
            <option value="gross_rate">每点收入最高</option>
          </select>
        </div>
        <div class="columns vehicle">
          <span>车辆</span><span>场次 / 击杀</span><span>胜率 / 经验</span><span>平均伤害</span
          ><span>平均协助</span><span>平均标伤</span><span>场均收入</span><span>总净收益</span
          ><span>场均净收益</span><span>收入 / 标伤</span><span>净收益 / 标伤</span>
        </div>
        <button class="list-row vehicle" v-for="v in r.vehicles" :key="v.id" @click="browse('vehicle', v.id)">
          <b
            >{{ vehicle(v.id)
            }}<small
              >{{ tier_label(a.meta[v.id].tier) }} · {{ kinds[a.meta[v.id].kind] }} ·
              {{ role_name(a.meta[v.id].role) }}</small
            ></b
          >
          <span
            >{{ v.count }} 场<small>场均击杀 {{ fmt(v.kills.value) }}</small
            ><small v-if="v.count < 20">样本少</small></span
          >
          <span data-label="胜率"
            >{{ pct(v.rate) }}<small>平均经验 {{ fmt(v.xp.value) }}</small></span
          >
          <span v-for="[key, label] in vehicle_metrics" :key="key" :data-label="label"
            >{{ fmt(v[key].value) }}<small v-if="v[key].n !== v.count">{{ v[key].n }} 场</small></span
          >
          <span data-label="场均收入">{{ fmt(v.economy.gross.mean) }}</span>
          <span data-label="总净收益" :class="money_class(v.net.value)"
            >{{ fmt(v.net.value) }}<small v-if="v.net.n !== v.count">{{ v.net.n }} 场</small></span
          >
          <span data-label="场均净收益" :class="money_class(v.economy.profit.mean)">{{
            fmt(v.economy.profit.mean)
          }}</span>
          <span data-label="收入 / 标伤">{{ fmt(v.economy.gross.rate) }}</span>
          <span data-label="净收益 / 标伤" :class="money_class(v.economy.profit.rate)">{{
            fmt(v.economy.profit.rate)
          }}</span>
          <chevron-right />
        </button>
      </section>
      <section v-else class="panel">
        <div class="row-title">
          <h2>{{ overview ? (f.sort ? '战斗精选' : '近期战斗') : '战斗流水' }} · {{ r.stats.count }} 场</h2>
          <router-link v-if="overview" :to="{ path: '/records', query: f }"
            >查看全部 <arrow-right
          /></router-link>
          <select v-else aria-label="排序" :value="f.sort || ''" @change="change('sort', $event)">
            <option value="">时间从新到旧</option>
            <option value="old">时间从旧到新</option>
            <option value="damage">伤害从高到低</option>
            <option value="points">标伤最高</option>
            <option value="net">净收益最高</option>
            <option value="loss">亏损最多</option>
            <option value="credits">收入最高</option>
            <option value="expense">支出最高</option>
            <option value="gross_rate">每点收入最高</option>
            <option value="net_rate">每点净收益最高</option>
          </select>
        </div>
        <div class="columns">
          <span>结果</span><span>时间 / 车辆</span><span>地图 / 模式</span><span>伤害 / 协助</span
          ><span>标伤 / 经验</span><span>收入</span><span>支出</span><span>净收益</span
          ><span>收入 / 标伤</span><span>净收益 / 标伤</span>
        </div>
        <button
          class="list-row"
          v-for="b in r.rows.slice(0, overview ? 5 : 20)"
          :key="b.id"
          @click="open(b.id)"
        >
          <b :class="b.result">{{ labels[b.result] }}</b>
          <span
            >{{ local_time(b.time).slice(0, 16) }}<b>{{ vehicle(b.vehicle) }}</b
            ><small v-if="b.pr != null || b.wtr != null"
              >PR {{ b.pr ?? '—' }} ({{ signed(b.pr_delta) }}) · WTR {{ b.wtr ?? '—' }} ({{
                signed(b.wtr_delta)
              }})</small
            ></span
          >
          <span
            >{{ map_name(b.map) }}<small>{{ mode_name(b.mode) }}</small></span
          >
          <span data-label="伤害"
            >{{ fmt(b.damage) }}<small>协助 {{ fmt(b.assist) }}</small
            ><small>击杀 {{ fmt(b.kills) }}</small></span
          >
          <span data-label="标伤"
            >{{ fmt(b.points) }}<small>经验 {{ fmt(b.xp) }}</small></span
          >
          <span data-label="收入">{{ fmt(b.credits) }}</span>
          <span data-label="支出">{{ fmt(b.expense) }}</span>
          <b data-label="净收益" :class="money_class(b.net)"
            >{{ fmt(b.net) }}<small v-if="b.discrepancy" class="mismatch">净额差异</small></b
          >
          <span data-label="收入 / 标伤">{{ fmt(b.gross_rate) }}</span>
          <span data-label="净收益 / 标伤" :class="money_class(b.net_rate)">{{ fmt(b.net_rate) }}</span
          ><chevron-right />
        </button>
        <div v-if="!overview && r.stats.count > 20" class="pager">
          <button :disabled="r.page === 1" @click="router.push({ query: { ...f, page: r.page - 1 } })">
            上一页</button
          >{{ r.page }} / {{ Math.ceil(r.stats.count / 20)
          }}<button
            :disabled="r.page * 20 >= r.stats.count"
            @click="router.push({ query: { ...f, page: r.page + 1 } })"
          >
            下一页
          </button>
        </div>
      </section>
    </template></template
  >
</template>

<style scoped>
.marks :is(th, td) {
  padding: 10px;
  border-bottom: 1px solid var(--line);
}
.marks thead { color: var(--gold) }
.marks .row-title { flex-wrap: wrap }
</style>
