<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import { useRoute } from 'vue-router'
import {
  Search as SearchIcon,
  Menu as MenuIcon,
  X,
  Trophy,
  ChartNoAxesCombined,
  ListFilter,
  Boxes,
  Target,
  LogIn,
  BookOpen,
  House,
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
import site_brand from './shared/ui/site-brand.vue'
import armor_art from './shared/ui/armor-art.vue'
import plugin_install from './shared/ui/plugin-install.vue'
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
const small_screen = matchMedia('(max-width: 950px)')
const mobile = ref(small_screen.matches)
const drawer = ref<HTMLDialogElement>()
const menu_open = ref(false)
function open_menu() {
  drawer.value?.showModal()
  menu_open.value = true
}
function close_menu() {
  drawer.value?.close()
  menu_open.value = false
}
function viewport_changed() {
  close_menu()
  mobile.value = small_screen.matches
}
function follow_link(event: MouseEvent) {
  if ((event.target as Element).closest('a')) close_menu()
}
small_screen.addEventListener('change', viewport_changed)
onUnmounted(() => small_screen.removeEventListener('change', viewport_changed))
watch(() => route.fullPath, close_menu)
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
const plugins = [
  { path: '/plugin', history: '/changelog', label: '履迹 · 战绩助手插件', icon: ChartNoAxesCombined },
  { path: '/vehicle-filter', history: '/vehicle-filter-changelog', label: '履迹 · 收益筛选插件', icon: ListFilter },
  { path: '/consumables', history: '/consumables-changelog', label: '履迹 · 给养管理器', icon: Boxes },
]
const current_plugin = computed(() =>
  plugins.find(({ path, history }) => route.path === path || route.path === history),
)
const signed_in = ref(false)
const session_ready = ref(false)
const players = computed(() => route.name === 'players')
const login_target = computed(() =>
  players.value
    ? {
        path: '/login',
        query: { players: String(route.params.player_id || ''), q: String(route.query.q || '') },
      }
    : '/login',
)
const login = computed(() => route.path === '/login')
const welcome = computed(() => online && !store.account)
const feedback = computed(() => online && route.path.startsWith('/feedback'))
const public_page = computed(
  () =>
    players.value ||
    feedback.value ||
    (online && (!!current_plugin.value || ['/web-changelog', '/local-files', '/status', '/marks', '/rankings'].includes(route.path))),
)
const importing = computed(
  () =>
    !login.value && !public_page.value && (route.path === '/' || !store.account || route.path === '/import'),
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
    <dialog
      ref="drawer"
      id="mobile-menu"
      aria-label="导航菜单"
      @click.self="close_menu"
      @close="menu_open = false"
      @cancel="menu_open = false"
    />
    <teleport defer to="#mobile-menu" :disabled="!mobile">
      <aside @click="follow_link">
        <div class="brand-row">
          <component :is="site_brand" />
          <button v-if="mobile" class="close-menu" type="button" aria-label="关闭菜单" @click="close_menu"><x /></button>
        </div>
        <div id="menu-tools" />
        <nav :class="{ online, welcome }" aria-label="主导航">
          <h2 v-if="online" class="nav-heading">战绩分析</h2>
          <router-link v-if="welcome" to="/" :class="{ active: route.path === '/' }"><house />首页</router-link>
          <template v-for="[path, label, icon] in links" :key="path">
            <router-link
              v-if="store.account || path === 'import'"
              :class="{
                active:
                  route.path !== '/' && importing
                    ? path === 'import'
                    : route.path === '/' + path || (route.params.id && path === 'records'),
              }"
              :to="{ path: '/' + path, query: public_page || login ? {} : route.query }"
              ><component :is="icon" />{{ label }}</router-link
            >
            <span v-else-if="!online" title="请先导入战绩"><component :is="icon" />{{ label }}</span>
          </template>
          <router-link v-if="welcome" to="/local-files" :class="{ active: route.path === '/local-files' }"
            ><book-open />目录说明</router-link
          >
          <template v-if="online">
            <h2 class="nav-heading">榜单与社区</h2>
            <router-link to="/rankings" :class="{ active: route.path === '/rankings' }"><trophy />单场榜</router-link>
            <router-link to="/marks" :class="{ active: route.path === '/marks' }"><target />环线推测</router-link>
            <router-link to="/feedback" :class="{ active: feedback }"><message-square-plus />建议广场</router-link>
            <h2 class="nav-heading">插件下载</h2>
            <router-link
              v-for="plugin in plugins"
              :key="plugin.path"
              :to="plugin.path"
              :class="{ active: current_plugin?.path === plugin.path }"
            >
              <component :is="plugin.icon" />{{ plugin.label }}
            </router-link>
          </template>
        </nav>
        <div class="side-bottom">
          <shield-check />{{
            current_plugin?.label ?? (
              route.path === '/web-changelog' ? '履迹 · Web 更新日志'
              : route.path === '/local-files' ? '履迹 · 战绩助手'
              : feedback
                ? '公开建议 · 匿名提交'
                : ['/status', '/marks', '/rankings'].includes(route.path)
                  ? '全站榜单 · 北京时间'
                  : players || login || store.cloud_id
                    ? '云端战绩'
                    : '本地处理 · 无需登录'
            )
          }}
        </div>
      </aside>
    </teleport>
    <main>
      <header>
        <button v-if="mobile" class="open-menu" type="button" aria-controls="mobile-menu" aria-haspopup="dialog"
          :aria-expanded="menu_open" aria-label="打开菜单" @click="open_menu"><menu-icon /></button>
        <router-link v-if="mobile" to="/" class="home-brand" aria-label="履迹首页">
          <component :is="site_brand" />
        </router-link>
        <span v-else><hard-drive /> 坦克世界 <i>/</i> 360 国服</span>
        <router-link
          v-if="online && !login"
          class="player-link"
          to="/players"
          aria-label="搜索账号"
          title="搜索账号"
          ><search-icon /><span>搜索账号</span></router-link
        >
        <teleport defer to="#menu-tools" :disabled="!mobile">
          <component v-if="online && !login" :is="plugin_install" />
          <span v-else-if="!online" class="status"><wifi-off /> 离线模式 · UTC+08:00</span>
        </teleport>
        <button
          class="theme-toggle"
          :class="{ standalone: login || (mobile && !online) }"
          @click="toggle_theme"
          :aria-label="light ? '切换至暗色' : '切换至亮色'"
        >
          <moon v-if="light" /><sun v-else /><span>{{ light ? '暗色' : '亮色' }}</span>
        </button>
        <router-link v-if="online && !login && !signed_in" class="login-link" :to="login_target">
          <log-in />邮箱登录
        </router-link>
        <router-link v-if="players && signed_in && !store.account" class="login-link" to="/overview"
          >我的战绩</router-link
        >
        <teleport defer to="#menu-tools" :disabled="!mobile">
          <select
            v-if="!login && store.accounts.length > 1"
            aria-label="选择账号"
            :value="store.account?.key"
            @change="store.switch_to(($event.target as HTMLSelectElement).value); close_menu()"
          >
            <option v-for="a in store.accounts" :key="a.key" :value="a.key">
              {{ a.key }}
            </option>
          </select>
          <button
            v-if="store.account && !login"
            aria-label="清空本次数据"
            title="清空本次数据"
            @click="store.clear(); close_menu()"
          >
            <trash-2 /><span v-if="mobile">清空本次数据</span>
          </button>
        </teleport>
      </header>
      <div class="content">
        <router-view
          v-if="online"
          name="cloud"
          @ready="session_ready = $event"
          @session="signed_in = $event"
        />
        <div v-if="store.error && !public_page" class="alert" role="alert">
          {{ store.error }} <button @click="store.error = ''">关闭</button>
        </div>
        <div v-if="importing" class="landing">
          <div v-if="!online || route.path !== '/import'" class="hero">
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
        <router-view v-else-if="players" :signed_in="signed_in" :ready="session_ready" />
        <router-view v-else-if="!login" />
        <footer v-if="online">
          <div class="footer-links">
            <router-link to="/">履迹首页</router-link>
            <router-link v-for="plugin in plugins" :key="plugin.path" :to="plugin.path">{{ plugin.label }}</router-link>
            <router-link to="/local-files">本地战绩目录</router-link>
            <router-link to="/status">平台状态</router-link>
          </div>
          <div class="footer-links">
            <a href="https://wot.ouj.com/hezi/index.html" target="_blank" rel="noopener noreferrer">偶游坦克世界盒子</a>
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
            <a href="https://ly.run" target="_blank" rel="noopener noreferrer">Broderick Labs</a>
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
