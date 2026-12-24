<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { Search, X } from 'lucide-vue-next'
import { tier_label, vehicle_term, type VehicleInfo } from '../../domain/catalog'
const props = defineProps<{
  choices: (VehicleInfo & { id: string; name: string })[]
  selected: string
  term: string
}>()
const emit = defineEmits<{ pick: [id: string, term: string] }>()
const input = ref<HTMLInputElement>(),
  open = ref(false),
  active = ref(-1)
const value = computed({
  get: () =>
    props.selected
      ? (props.choices.find((v) => v.id === props.selected)?.name ?? props.selected)
      : props.term,
  set: (s: string) => {
    open.value = true
    emit('pick', '', s)
  },
})
const matches = computed(() => {
  const term = vehicle_term(props.term)
  return props.choices.filter((v) => v.search.includes(term))
})
watch(matches, () => (active.value = -1))
function focus_input() {
  open.value = true
  input.value?.select()
}
function close_menu() {
  open.value = false
  active.value = -1
}
function choose(id: string) {
  open.value = false
  emit('pick', id, '')
  input.value?.blur()
}
function move(delta: number) {
  open.value = true
  const n = matches.value.length
  if (!n) return
  active.value = active.value < 0 ? (delta > 0 ? 0 : n - 1) : (active.value + n + delta) % n
  nextTick(() =>
    document.getElementById('vehicle-choice-' + active.value)?.scrollIntoView({ block: 'nearest' }),
  )
}
function enter(event: KeyboardEvent) {
  if (event.isComposing || !open.value) return
  const chosen = matches.value[active.value]
  if (chosen) choose(chosen.id)
  else open.value = false
}
</script>
<template>
  <div class="picker">
    <label for="vehicle-input">车辆</label>
    <div class="control">
      <search />
      <input
        ref="input"
        id="vehicle-input"
        v-model="value"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="open"
        aria-controls="vehicle-choices"
        :aria-activedescendant="open && active >= 0 ? 'vehicle-choice-' + active : undefined"
        placeholder="输入车名、代号或编号"
        autocomplete="off"
        @focus="focus_input"
        @click="open = true"
        @blur="close_menu"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.enter="enter"
        @keydown.esc="open = false"
      />
      <button v-if="value" type="button" aria-label="清除车辆筛选" @click="choose('')"><x /></button>
    </div>
    <div v-if="open" role="listbox" id="vehicle-choices" aria-label="车辆候选" @mousedown.prevent>
      <div v-if="!matches.length" class="empty">未找到匹配的车辆</div>
      <div
        v-for="(item, i) in matches"
        :id="'vehicle-choice-' + i"
        :key="item.id"
        role="option"
        :aria-selected="selected === item.id"
        :class="{ active: i === active }"
        @click="choose(item.id)"
      >
        <span>{{ item.name }}</span
        ><small>{{ tier_label(item.tier) }} · #{{ item.id }}</small>
      </div>
    </div>
  </div>
</template>
<style scoped>
.picker {
  position: relative;
  grid-column: span 2;
  min-width: 0;
}
.picker label {
  display: block;
}
.control {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 5px;
  background: var(--panel);
  border-radius: 5px;
  height: 38px;
  border: 1px solid #414a54;
  padding: 0 9px;
}
.control:focus-within {
  border-color: var(--gold);
}
.control svg {
  color: var(--mute);
  width: 16px;
  flex-shrink: 0;
}
.control input {
  flex: 1;
  min-width: 0;
  margin: 0;
  outline: 0;
  font-size: 14px;
}
.control button {
  min-width: 0;
  padding: 4px;
}
[role='listbox'] {
  position: absolute;
  z-index: 10;
  top: calc(100% + 5px);
  width: 100%;
  max-height: min(290px, 40vh);
  overflow: auto;
  overscroll-behavior: contain;
  background: var(--panel);
  border: 1px solid var(--line);
  border-radius: 7px;
  box-shadow: 0 10px 24px #0002;
}
[role='option'],
.empty {
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  padding: 9px 10px;
  gap: 6px;
  font-size: 14px;
}
[role='option']:hover,
.active,
[aria-selected='true'] {
  background: var(--bg);
  color: var(--gold);
}
small,
.empty {
  color: var(--mute);
  white-space: nowrap;
}
[data-theme='light'] .control {
  border-color: #c8d1db;
}
</style>
