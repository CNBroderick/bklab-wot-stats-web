<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { Copy, X, Search } from 'lucide-vue-next'
import { field_rows, parse_source } from '../../domain/player-detail'
import type { Detail } from '../../data/import'

const props = defineProps<{
  player: Detail['players'][number]
  own: boolean
  vehicle_name: string
  team_name: string
}>()
const emit = defineEmits<{ close: [] }>()
const modal = ref<HTMLDialogElement>()
const query = ref(''),
  active = ref('车辆结算'),
  copy_text = ref('复制 JSON')
const raw_mode = computed(() => active.value === '原始 JSON')
const sections = computed(() => {
  const data = parse_source(props.player.source_json)
  const result = []
  for (const [kind, heading] of [
    ['vehicles', '车辆结算'],
    ['players', '玩家资料'],
    ['avatars', '战斗记录'],
    ['personal', props.own ? '个人结算' : '交战明细'],
  ]) {
    for (const [id, v] of Object.entries(data[kind] ?? {})) {
      const records = kind === 'vehicles' && Array.isArray(v) ? v : [v]
      for (const [i, item] of records.entries()) {
        const path = kind + '.' + id + (Array.isArray(v) && kind === 'vehicles' ? '[' + i + ']' : '')
        const name =
          kind === 'personal' && props.own ? (id === 'avatar' ? '个人奖励与任务' : '个人车辆结算') : heading
        result.push({ tab: heading, name, path, rows: field_rows(item) })
      }
    }
  }
  return result
})
const tabs = computed(() => [
  ...new Set(sections.value.map((s) => s.tab)),
  ...(query.value.trim() ? ['搜索结果'] : []),
  '原始 JSON',
])
function choose(tab: string) {
  active.value = tab
  if (tab !== '搜索结果') query.value = ''
}
function navigate(e: KeyboardEvent) {
  const list = tabs.value
  const i = list.indexOf(active.value)
  const target = list[(i + (e.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length]
  choose(target)
  modal.value?.querySelectorAll<HTMLButtonElement>('[role=tab]')[list.indexOf(target)]?.focus()
}
const shown = computed(() => {
  const needle = query.value.trim().toLowerCase()
  if (!needle) return sections.value.filter((s) => s.tab === active.value)
  return sections.value
    .map((s) => ({
      ...s,
      rows: s.rows.filter((r) =>
        [s.name, s.path, r.label, r.key, r.value].join(' ').toLowerCase().includes(needle),
      ),
    }))
    .filter((s) => s.rows.length)
})
const count = computed(() => shown.value.reduce((n, s) => n + s.rows.length, 0))
let timer: number | undefined
async function copy_source() {
  try {
    await navigator.clipboard.writeText(props.player.source_json)
    copy_text.value = '已复制'
  } catch {
    choose('原始 JSON')
    copy_text.value = '请手动复制'
  }
  clearTimeout(timer)
  timer = window.setTimeout(() => {
    copy_text.value = '复制 JSON'
  }, 2200)
}
onMounted(() => modal.value?.showModal())
onBeforeUnmount(() => {
  clearTimeout(timer)
  modal.value?.close()
})
</script>
<template>
  <dialog ref="modal" aria-labelledby="player-title" @close="emit('close')" @click.self="modal?.close()">
    <div class="sheet">
      <div class="top">
        <div class="identity">
          <div>
            <small>{{ team_name }}{{ own ? ' · 本人' : '' }}　{{ vehicle_name }}</small>
            <h2 id="player-title">{{ player.name }}</h2>
          </div>
          <button aria-label="关闭玩家详情" @click="modal?.close()"><x /></button>
        </div>
        <div
          class="toolbar"
          role="tablist"
          aria-label="玩家结算分组"
          @keydown.right.prevent="navigate"
          @keydown.left.prevent="navigate"
        >
          <button
            v-for="(tab, i) in tabs"
            :id="'player-tab-' + i"
            :key="tab"
            role="tab"
            :aria-selected="active === tab"
            :tabindex="active === tab ? 0 : -1"
            aria-controls="player-panel"
            @click="choose(tab)"
          >
            {{ tab }}
          </button>
        </div>
        <label v-if="!raw_mode" class="lookup"
          ><search />
          <input
            v-model="query"
            @input="active = ($event.target as HTMLInputElement).value.trim() ? '搜索结果' : '车辆结算'"
            type="search"
            aria-label="搜索结算字段"
            placeholder="跨标签搜索中文名称、字段名或值"
          /><span>{{ count }} 项</span></label
        >
        <div v-else class="identity">
          <small>仅本行的原始片段，分享前请脱敏。</small
          ><button class="copy" @click="copy_source"><copy />{{ copy_text }}</button>
        </div>
      </div>
      <div
        class="body"
        role="tabpanel"
        id="player-panel"
        :aria-labelledby="'player-tab-' + tabs.indexOf(active)"
        :key="active + query"
      >
        <pre v-if="raw_mode" tabindex="0">{{ player.source_json }}</pre>
        <template v-else>
          <p v-if="active === '交战明细'">以下数据来自本人视角。</p>
          <p v-if="!count">没有找到匹配字段。</p>
          <section v-for="section in shown" :key="section.path">
            <div class="group-title">
              {{ section.name }} · {{ section.rows.length }} 项 <code>{{ section.path }}</code>
            </div>
            <dl>
              <div v-for="(row, i) in section.rows" :key="i">
                <dt>
                  {{ row.label }}<code>{{ row.key }}</code>
                </dt>
                <dd>{{ row.value }}</dd>
              </div>
            </dl>
          </section>
        </template>
      </div>
    </div>
  </dialog>
</template>
<style scoped>
dialog {
  position: fixed;
  inset: 0;
  margin: auto;
  padding: 0;
  width: min(790px, 96vw);
  max-width: 96vw;
  max-height: 94dvh;
  border: 1px solid var(--line);
  border-radius: 16px;
  color: inherit;
  background: var(--panel);
  overflow: hidden;
}
dialog::backdrop {
  background: rgb(7 13 20 / 0.65);
}
.sheet {
  display: flex;
  flex-direction: column;
  height: min(890px, 92dvh);
}
.top,
.body {
  padding: 18px 22px;
}
.top {
  border-bottom: 1px solid var(--line);
}
.body {
  overflow: auto;
  overscroll-behavior: contain;
}
.identity,
.toolbar,
.lookup {
  display: flex;
  gap: 10px;
  align-items: center;
}
.identity {
  justify-content: space-between;
  overflow-wrap: anywhere;
}
.identity h2 {
  font-size: 21px;
  margin: 0;
}
small,
code,
.lookup {
  color: var(--mute);
  font-size: 12px;
}
.toolbar {
  margin: 14px 0;
  flex-wrap: wrap;
  gap: 5px;
}
button {
  padding: 7px 10px;
  border-radius: 7px;
  font-size: 13px;
  gap: 6px;
}
button[aria-selected='true'] {
  background: var(--bg);
  color: var(--gold);
  font-weight: bold;
}
.copy {
  margin-left: auto;
}
.lookup {
  border: 1px solid var(--line);
  background: var(--bg);
  border-radius: 8px;
  padding: 0 10px;
  white-space: nowrap;
}
.lookup input {
  background: none;
  min-width: 0;
  border: none;
  flex: 1;
  font-size: 14px;
  padding: 9px 0;
  color: var(--mute);
}
.lookup:focus-within {
  border-color: var(--gold);
}
section {
  margin: 0 0 14px;
}
.group-title {
  padding: 10px;
  background: var(--bg);
  border-radius: 6px;
  color: var(--gold);
  font-weight: 600;
  font-size: 14px;
  overflow-wrap: anywhere;
}
.group-title code {
  margin-left: 8px;
  font-weight: 400;
}
dl > div {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  align-items: center;
  gap: 14px;
  padding: 8px 10px;
  font-size: 14px;
  overflow-wrap: anywhere;
  border-bottom: 1px solid var(--line);
}
dt code {
  display: block;
}
dd {
  text-align: right;
  font-variant-numeric: tabular-nums;
  user-select: all;
  white-space: pre-wrap;
}
pre {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: var(--bg);
  padding: 14px;
  font:
    13px/1.65 Consolas,
    monospace;
  border-radius: 8px;
}
@media (max-width: 570px) {
  .top,
  .body {
    padding: 12px;
  }
  .toolbar button {
    font-size: 12px;
    padding: 6px;
  }
  .toolbar svg {
    display: none;
  }
  .group-title code {
    display: block;
    margin-left: 0;
  }
}
</style>
