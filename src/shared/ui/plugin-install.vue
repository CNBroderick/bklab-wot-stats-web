<script setup lang="ts">
import { ref } from 'vue'
import { Download, FolderOpen, X } from 'lucide-vue-next'
import release from '../../data/plugin-release.json'

const { wotVersion: client, fileName: file_name, downloadUrl: url, sha256, size, version, wbp } = release
const modal = ref<HTMLDialogElement>()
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
  <div class="plugin-links">
    <router-link class="version-link" to="/changelog" title="查看插件更新日志"
      >插件 v{{ version }} · 更新日志</router-link
    >
    <a :href="url" :download="file_name"><download />下载插件</a>
    <a :href="wbp.downloadUrl" :download="wbp.fileName" title="偶游坦克世界盒子增强包">下载 WBP</a>
    <button @click="modal?.showModal()">安装插件</button>
  </div>
  <dialog ref="modal" aria-labelledby="plugin-heading" @cancel="busy && $event.preventDefault()">
    <div class="plugin-head">
      <h2 id="plugin-heading">履迹 · 战绩助手</h2>
      <button aria-label="关闭安装窗口" :disabled="busy" @click="modal?.close()">
        <x />
      </button>
    </div>
    <p>v{{ version }} · 360 国服 {{ client }} · {{ Math.ceil(size / 1024) }} KB</p>
    <p>
      请先退出游戏。选择游戏目录下的
      <b>mods</b> 文件夹，浏览器会将插件写入已有的版本目录。
    </p>
    <code>mods\{{ client }}\{{ file_name }}</code>
    <div class="plugin-buttons">
      <button v-if="picker.showDirectoryPicker" class="primary" :disabled="busy" @click="install">
        <folder-open />选择目录安装
      </button>
      <a class="secondary" :href="url" :download="file_name"><download />下载 .wotmod</a>
    </div>
    <p v-if="!picker.showDirectoryPicker">当前浏览器请手动安装，或使用桌面版 Chrome、Edge 选择目录安装。</p>
    <strong role="status">{{ message }}</strong>
    <p>手动安装时，将下载的文件放入上述目录，无需解压。请只保留一个版本的履迹插件。</p>
    <div class="box-install">
      <b>偶游坦克世界盒子</b>
      <p>使用盒子时，下载后双击 WBP，在「工具 → 增强包管理」查看。无需解压，也无需重复安装 WOTMOD。</p>
      <a class="secondary" :href="wbp.downloadUrl" :download="wbp.fileName"
        ><download />下载 WBP · {{ Math.ceil(wbp.size / 1024) }} KB</a
      >
    </div>
    <p>重新启动游戏，在大厅通知中心打开「插件设置」。默认仅导出到本机，云端同步需手动开启。</p>
  </dialog>
</template>
<style scoped>
.plugin-links,
.plugin-head,
.plugin-buttons,
a {
  display: flex;
  align-items: center;
  gap: 10px;
}
.plugin-links {
  color: var(--gold);
  font-size: 13px;
  margin-left: auto;
  white-space: nowrap;
}
.version-link {
  padding: 3px 8px;
  border: 1px solid color-mix(in srgb, var(--gold) 35%, transparent);
  border-radius: 6px;
  background: color-mix(in srgb, var(--gold) 8%, transparent);
}
.plugin-links {
  flex-wrap: wrap;
}
.box-install {
  border-top: 1px solid var(--line);
  padding-top: 14px;
  margin-top: 16px;
}
.box-install a {
  width: fit-content;
}
.plugin-links a {
  gap: 4px;
}
.plugin-links :is(a, button):hover {
  text-decoration: underline;
}
dialog {
  margin: auto;
  padding: 24px;
  border-radius: 14px;
  background: var(--panel);
  color: inherit;
  width: min(95vw, 510px);
  border: 1px solid var(--line);
  line-height: 1.7;
  font-size: 14px;
}
dialog::backdrop {
  background: #070d14aa;
}
.plugin-head {
  justify-content: space-between;
}
h2 {
  font-size: 20px;
  font-weight: 700;
}
p {
  margin: 12px 0;
}
code {
  overflow-wrap: anywhere;
  font-size: 13px;
}
.plugin-buttons {
  flex-wrap: wrap;
  margin: 18px 0;
}
strong,
code {
  color: var(--gold);
}
@media (max-width: 640px) {
  .plugin-links {
    font-size: 12px;
    gap: 6px;
    justify-content: space-between;
    width: 100%;
    margin-left: 0;
  }
  .plugin-links svg {
    display: none;
  }
}
</style>
