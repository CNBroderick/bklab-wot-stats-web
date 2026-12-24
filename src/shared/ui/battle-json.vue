<script setup lang="ts">
import { computed, ref } from 'vue'
import { Braces, Download, X } from 'lucide-vue-next'
import { parse_source } from '../../domain/player-detail'
const props = defineProps<{ raw_text: string; battle_id: string }>()
const modal = ref<HTMLDialogElement>()
const formatted = ref(true)
const preview = computed(() =>
  formatted.value ? JSON.stringify(parse_source(props.raw_text, true), null, 2) : props.raw_text,
)
function save() {
  const url = URL.createObjectURL(new Blob([props.raw_text], { type: 'application/json;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = props.battle_id + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
</script>
<template>
  <div class="tools">
    <button class="secondary" @click="modal?.showModal()"><braces />查看整场 JSON</button>
    <button class="secondary" @click="save"><download />下载原始 JSON</button>
  </div>
  <dialog ref="modal" aria-labelledby="raw-title" @click.self="modal?.close()">
    <div class="sheet">
      <div class="tools">
        <h2 id="raw-title">原始战斗 JSON</h2>
        <button aria-label="关闭整场 JSON" @click="modal?.close()"><x /></button>
      </div>
      <small>{{ battle_id }}.json · 包含所有玩家的原始信息，分享前请脱敏。</small>
      <div class="tools">
        <label><input type="checkbox" v-model="formatted" /> 格式化预览</label
        ><button class="secondary" @click="save"><download />下载原始 JSON</button>
      </div>
      <pre tabindex="0">{{ preview }}</pre>
    </div>
  </dialog>
</template>
<style scoped>
.tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: 12px 0;
}
.tools button {
  padding: 5px 9px;
  font-size: 13px;
  gap: 6px;
}
dialog {
  position: fixed;
  inset: 0;
  margin: auto;
  padding: 0;
  border-radius: 14px;
  color: inherit;
  background: var(--panel);
  width: min(930px, 96vw);
  max-width: 96vw;
  max-height: 94dvh;
  border: 1px solid var(--line);
}
dialog::backdrop {
  background: #070d14aa;
}
.sheet {
  height: min(890px, 92dvh);
  display: flex;
  flex-direction: column;
  padding: 0 16px 16px;
}
.sheet .tools {
  justify-content: space-between;
}
small,
label {
  font-size: 13px;
  color: var(--mute);
  overflow-wrap: anywhere;
}
pre {
  overflow: auto;
  overscroll-behavior: contain;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  tab-size: 2;
  padding: 14px;
  border-radius: 8px;
  background: var(--bg);
  font:
    13px/1.6 Consolas,
    monospace;
}
</style>
