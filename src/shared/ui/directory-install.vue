<script setup lang="ts">
import { ref } from 'vue'
import { FolderOpen } from 'lucide-vue-next'
import release from '../../data/plugin-release.json'
const { wotVersion: client, fileName: file_name, downloadUrl: url, sha256, size } = release
const busy = ref(false)
const message = ref('')
const picker = window as Window & {
  showDirectoryPicker?: (options: { mode: 'readwrite' }) => Promise<FileSystemDirectoryHandle>
}
async function verified(data: ArrayBuffer) {
  if (data.byteLength !== size) return false
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', data))
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('') === sha256
}
async function install() {
  if (!picker.showDirectoryPicker || busy.value) return
  busy.value = true
  message.value = ''
  try {
    const folder = await picker.showDirectoryPicker({ mode: 'readwrite' })
    if (folder.name !== client && folder.name.toLowerCase() !== 'mods') {
      message.value = '目录不匹配，请选择游戏的 mods 文件夹或其中的 ' + client + ' 文件夹。'
      return
    }
    const target = folder.name === client ? folder : await folder.getDirectoryHandle(client)
    for await (const name of (
      target as FileSystemDirectoryHandle & { keys(): AsyncIterable<string> }
    ).keys()) {
      if (/^bklab[.]wot[.]stats_[0-9.]+[.]wotmod$/i.test(name) && name !== file_name) {
        message.value = '发现旧插件 ' + name + '，请先将它移出版本目录，再点击安装。'
        return
      }
    }
    let existing: FileSystemFileHandle | undefined
    try {
      existing = await target.getFileHandle(file_name)
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'NotFoundError')) throw e
    }
    if (existing) {
      if (await verified(await (await existing.getFile()).arrayBuffer())) {
        message.value = '已安装当前版本，文件校验通过。'
        return
      }
      if (!window.confirm('已存在同名文件，是否替换 ' + file_name + '？')) return
    }
    message.value = '正在下载并校验安装包…'
    const result = await fetch(url, {
      credentials: 'omit',
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
    })
    if (!result.ok) throw Error()
    const data = await result.arrayBuffer()
    if (!(await verified(data))) {
      message.value = '安装包校验失败，未写入。请刷新网页后重试。'
      return
    }
    message.value = '正在安装…'
    const handle = existing ?? (await target.getFileHandle(file_name, { create: true }))
    const stream = await handle.createWritable()
    try {
      await stream.write(data)
      await stream.close()
    } catch (e) {
      await stream.abort().catch(() => {})
      throw e
    }
    message.value = (await verified(await (await handle.getFile()).arrayBuffer()))
      ? '安装成功，文件校验通过。请重新启动游戏。'
      : '写入后校验失败，请手动安装。'
  } catch (e) {
    const code = e instanceof DOMException ? e.name : ''
    message.value =
      code === 'AbortError'
        ? '已取消安装。'
        : code === 'NotFoundError'
          ? '找不到对应版本目录，请检查游戏版本。'
          : code === 'NotAllowedError'
            ? '未获得写入权限，请重新授权或手动安装。'
            : '安装失败，请检查网络和目录权限，或手动安装。'
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <div v-if="picker.showDirectoryPicker" class="picker">
    <button title="选择游戏的 mods 文件夹，由浏览器校验后安装" :disabled="busy" @click="install">
      <folder-open />选择目录安装
    </button>
    <p v-if="message" role="status">{{ message }}</p>
  </div>
</template>
<style scoped>
@media (max-width: 740px) {
  .picker {
    display: contents;
  }
  .picker button {
    grid-column: 2;
    grid-row: 1;
  }
  .picker p {
    grid-column: 1 / -1;
  }
}
button {
  font-size: 14px;
  font-weight: 600;
  color: var(--gold);
  cursor: pointer;
  gap: 8px;
}
button:hover {
  text-decoration: underline;
}
button svg {
  width: 16px;
  height: 16px;
}
p {
  margin-top: 8px;
  font-size: 14px;
  color: var(--mute);
}
</style>
