<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRoute } from 'vue-router'
import {
  MessageSquarePlus,
  LayoutDashboard,
  Coins,
  Layers3,
  History,
  MapPinned,
  FolderOpen,
  ShieldCheck,
  FolderPlus,
  FilePlus2,
  ArrowRight,
  HardDrive,
  Trash2,
  WifiOff,
  Sun,
  Moon,
} from 'lucide-vue-next'
import { use_stats } from './app/store'
import armor_art from './shared/ui/armor-art.vue'
import site_stats from './shared/ui/site-stats.vue'
import plugin_install from './shared/ui/plugin-install.vue'
import cloud_panel from './pages/cloud-panel.vue'
import { online } from './data/cloud'
if (!online) document.title = '履迹 · 离线版'
const light = ref(matchMedia('(prefers-color-scheme: light)').matches)
try {
  const saved = localStorage.getItem('wot-theme')
  if (saved) light.value = saved === 'light'
} catch {}
function apply_theme() {
  document.documentElement.dataset.theme = light.value ? 'light' : 'dark'
}
function toggle_theme() {
  light.value = !light.value
  apply_theme()
  try {
    localStorage.setItem('wot-theme', document.documentElement.dataset.theme!)
  } catch {}
}
apply_theme()
const store = use_stats(),
  route = useRoute()
const folder = ref<HTMLInputElement>(),
  files = ref<HTMLInputElement>(),
  hover = ref(false)
const links = [
  ['overview', '战绩总览', LayoutDashboard],
  ['vehicles', '车辆库', Layers3],
  ['economy', '银币分析', Coins],
  ['records', '战斗记录', History],
  ['maps', '地图统计', MapPinned],
  ['import', '本地导入', FolderOpen],
] as const
const feedback = computed(() => online && route.path.startsWith('/feedback'))
const public_page = computed(
  () => feedback.value || (online && ['/changelog', '/plugin', '/local-files'].includes(route.path)),
)
const importing = computed(
  () => !public_page.value && (route.path === '/' || !store.account || route.path === '/import'),
)
const default_path = String.raw`%USERPROFILE%\Documents\坦克世界战绩`
const copy_label = ref('复制路径')
async function copy_path() {
  try {
    await navigator.clipboard.writeText(default_path)
    copy_label.value = '已复制'
  } catch {
    copy_label.value = '请选中路径手动复制'
  }
  setTimeout(() => {
    copy_label.value = '复制路径'
  }, 3000)
}
function choose(e: Event) {
  const input = e.target as HTMLInputElement
  if (input.files?.length) store.load(input.files)
  input.value = ''
}
function drop(e: DragEvent) {
  hover.value = false
  if (e.dataTransfer) store.load(e.dataTransfer)
}
</script>
<template>
  <div class="shell" @dragover.prevent="hover = true" @drop.prevent="drop">
    <aside>
      <div class="brand">
        <svg viewBox="0 0 40 44" width="35" fill="currentColor">
          <path d="M1 3h38v24L20 42 1 27z" />
          <path fill="#16191e" d="M7 9h26v6H23v13l10-8v5L20 36 7 25v-5l10 8V15H7z" />
        </svg>
        <div>
          履迹<small>{{ online ? 'WOT STATS' : '离线版' }}</small>
        </div>
      </div>
      <nav :class="{ online }">
        <template v-for="[path, label, icon] in links" :key="path">
          <router-link
            v-if="store.account || path === 'import'"
            :class="{
              active: importing
                ? path === 'import'
                : route.path === '/' + path || (route.params.id && path === 'records'),
            }"
            :to="{ path: '/' + path, query: route.query }"
            ><component :is="icon" />{{ label }}</router-link
          >
          <span v-else title="请先导入战绩"><component :is="icon" />{{ label }}</span>
        </template>
        <router-link v-if="online" to="/feedback" :class="{ active: feedback }"
          ><message-square-plus />建议广场</router-link
        >
      </nav>
      <div class="side-bottom">
        <shield-check />{{
          ['/changelog', '/plugin', '/local-files'].includes(route.path)
            ? '履迹 · 战绩助手'
            : feedback
              ? '公开建议 · 匿名提交'
              : '本地处理 · 无需登录'
        }}
      </div>
    </aside>
    <main>
      <header>
        <span><hard-drive /> 坦克世界 <i>/</i> 360 国服</span>
        <component v-if="online" :is="plugin_install" />
        <a v-if="online" class="status" href="/offline.html" download="wot-stats.html">下载离线版</a>
        <span v-else class="status"><wifi-off /> 离线模式 · UTC+08:00</span>
        <button class="theme-toggle" @click="toggle_theme" :aria-label="light ? '切换至暗色' : '切换至亮色'">
          <moon v-if="light" /><sun v-else />{{ light ? '暗色' : '亮色' }}
        </button>
        <select
          v-if="store.accounts.length > 1"
          aria-label="选择账号"
          :value="store.account?.key"
          @change="store.switch_to(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="a in store.accounts" :key="a.key" :value="a.key">
            {{ a.key }}
          </option>
        </select>
        <button v-if="store.account" aria-label="清空本次数据" title="清空本次数据" @click="store.clear">
          <trash-2 />
        </button>
      </header>
      <div class="content">
        <component v-if="online && !public_page" :is="cloud_panel" />
        <div v-if="store.error && !public_page" class="alert" role="alert">
          {{ store.error }} <button @click="store.error = ''">关闭</button>
        </div>
        <div v-if="importing" class="landing">
          <div class="hero">
            <component :is="armor_art" />
            <div class="intro">
              <div class="eyebrow">战绩分析中心</div>
              <h1>{{ online ? '坦克世界战绩分析' : '本地战绩导入' }}</h1>
              <p>查看单场结算、车辆均伤、地图胜率、银币净收益和 WTR 趋势。</p>
              <router-link v-if="online" class="guide-entry" to="/plugin"
                >下载履迹战绩助手 · 查看安装说明 →</router-link
              >
            </div>
          </div>
          <section class="drop">
            <folder-plus class="folder-icon" />
            <h2>拖入账号文件夹或战绩文件</h2>
            <p>支持 JSON、JSONL 和 GZIP 压缩文件</p>
            <div class="actions">
              <button class="primary" @click="folder?.click()"><folder-open />选择文件夹</button
              ><button class="secondary" @click="files?.click()"><file-plus-2 />选择文件</button>
            </div>
            <button class="example" @click="store.load('demo')">体验示例战绩 <arrow-right /></button>
          </section>
          <div class="notes">
            <div>
              <h3><folder-open />在哪里找到战绩？</h3>
              <p>将下方路径粘贴到文件资源管理器地址栏，按回车后选择以账号 ID 命名的文件夹。</p>
              <div class="local-path">
                <code>{{ default_path }}</code
                ><button @click="copy_path">{{ copy_label }}</button>
              </div>
              <p>如果已迁移「文档」目录，请在游戏插件中点击「打开目录」。</p>
            </div>
            <div>
              <h3><shield-check />文件只在本机读取</h3>
              <p>无需上传，刷新或关闭页面后需重新导入。导入新目录会替换本次数据。</p>
            </div>
          </div>
        </div>
        <router-view v-else />
        <footer v-if="online">
          <component :is="site_stats" />
          <div class="actions" style="margin-top: 14px; flex-wrap: wrap; color: var(--mute); font-size: 13px">
            <router-link to="/">履迹首页</router-link>
            <router-link to="/plugin">插件安装指南</router-link>
            <router-link to="/local-files">本地战绩目录</router-link>
            <a
              href="https://github.com/CNBroderick/bklab-wot-stats-web"
              target="_blank"
              rel="noopener noreferrer"
              >Web GitHub</a
            >
            <a
              href="https://github.com/CNBroderick/bklab-wot-stats-plugin"
              target="_blank"
              rel="noopener noreferrer"
              >插件 GitHub</a
            >
          </div>
        </footer>
      </div>
    </main>
    <input hidden ref="folder" type="file" webkitdirectory multiple @change="choose" />
    <input hidden ref="files" type="file" multiple accept=".json,.jsonl,.gz" @change="choose" />
    <div v-if="hover" class="overlay" @dragleave.self="hover = false">松开以导入战绩</div>
    <div v-if="store.busy" class="overlay" role="status">
      {{ store.progress }}<button class="secondary" @click="store.cancel">取消导入</button>
    </div>
  </div>
</template>
