<script setup lang="ts">
import { computed, ref } from 'vue'
import { Braces, Download, X } from 'lucide-vue-next'
import { battle_preview } from '../../domain/player-detail'
const props = defineProps<{ raw_text: string; battle_id: string }>()
const modal = ref<HTMLDialogElement>()
const formatted = ref(true)
const readable = ref(true)
const preview = computed(() =>
  formatted.value
    ? battle_preview(props.raw_text, readable.value)
    : { json: props.raw_text, hidden: 0, decoded: 0 },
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
        <label><input type="checkbox" v-model="formatted" /> 格式化预览</label>
        <label v-if="formatted"><input type="checkbox" v-model="readable" /> 易读模式</label>
        <button class="secondary" @click="save"><download />下载原始 JSON</button>
      </div>
      <small v-if="preview.hidden || preview.decoded" role="status">
        <template v-if="preview.decoded">已转换嵌套的 Unicode 转义。</template>
        <template v-if="preview.hidden"
          >已折叠 {{ preview.hidden }} 个含控制字符的值，原文件中的 � 无法还原。</template
        >
        关闭易读模式可查看转义内容，下载保留原文。
      </small>
      <pre tabindex="0">{{ preview.json }}</pre>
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
