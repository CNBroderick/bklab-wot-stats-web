<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue'
import { ChevronDown } from 'lucide-vue-next'

defineProps<{ label: string }>()
const root = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const open = ref(false)
function close_outside(event: Event) {
  if (!root.value?.contains(event.target as Node)) open.value = false
}
function escape_menu(event: KeyboardEvent) {
  if (open.value) {
    event.preventDefault()
    dismiss()
  }
}
function dismiss() {
  if (!open.value) return
  open.value = false
  trigger.value?.focus()
}
onMounted(() => {
  document.addEventListener('pointerdown', close_outside)
  document.addEventListener('focusin', close_outside)
})
onUnmounted(() => {
  document.removeEventListener('pointerdown', close_outside)
  document.removeEventListener('focusin', close_outside)
})
</script>
<template>
  <div ref="root" class="action-list" @keydown.esc="escape_menu">
    <button ref="trigger" type="button" :aria-expanded="open" @click="open = !open">
      <slot name="icon" />{{ label }}<chevron-down class="arrow" />
    </button>
    <div v-show="open" class="choices" @click="($event.target as Element).closest('button,a') && dismiss()">
      <slot />
    </div>
  </div>
</template>
<style scoped>
.action-list {
  position: relative;
  font-size: 14px;
}
.action-list > button {
  gap: 6px;
  padding: 6px 10px;
  min-height: 36px;
  border: 1px solid var(--line);
  border-radius: 6px;
  white-space: nowrap;
}
button[aria-expanded='true'] {
  color: var(--gold);
  border-color: currentColor;
}
.arrow {
  width: 14px;
}
button[aria-expanded='true'] .arrow {
  transform: rotate(180deg);
}
.choices {
  position: absolute;
  right: 0;
  top: calc(100% + 6px);
  z-index: 2;
  width: min(244px, 76vw);
  max-height: calc(100dvh - 130px);
  overflow-y: auto;
  padding: 6px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--panel);
  color: var(--mute);
  box-shadow: 0 10px 30px #0003;
}
.choices :deep(:is(a, button)) {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: 6px;
  text-align: left;
}
.choices :deep(:is(a, button):hover) {
  background: var(--bg);
  color: var(--gold);
}
.choices :deep(hr) {
  border-color: var(--line);
  margin: 5px;
}
@media (max-width: 640px) {
  .action-list {
    font-size: 13px;
  }
  .action-list > button {
    padding-inline: 7px;
    gap: 4px;
  }
  .plugin-links .choices {
    left: 0;
    right: auto;
  }
}
</style>
