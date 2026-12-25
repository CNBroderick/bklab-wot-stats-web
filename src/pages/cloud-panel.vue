<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import action_list from '../shared/ui/action-list.vue'
import { Cloud as CloudIcon, RefreshCw, CircleUserRound, Mail, Trash2, LogOut } from 'lucide-vue-next'
import * as cloud from '../data/cloud'
import type { Entry } from '../data/import'
import { use_stats } from '../app/store'
const emit = defineEmits<{ session: [active: boolean]; ready: [ready: boolean] }>()
const route = useRoute()
const router = useRouter()
const browsing = computed(() => route.name === 'players')
const login = computed(() => route.path === '/login')
const store = use_stats()
const profile = ref<cloud.Profile>(),
  account = ref(''),
  months = ref<string[]>([]),
  scope = ref('recent')
const message = ref(''),
  busy = ref(''),
  expanded = ref(false),
  email = ref(''),
  code = ref(''),
  totp = ref(''),
  bound = ref('')
watch(profile, (value) => emit('session', !!value), { immediate: true })
watch(login, () => {
  expanded.value = false
  email.value = code.value = totp.value = ''
  if (!profile.value) message.value = ''
})
let controller: AbortController | undefined
const full = ref(true)
async function reset() {
  cloud.forget()
  if (store.cloud_id) store.clear()
  profile.value = undefined
  account.value = ''
  months.value = []
  bound.value = email.value = code.value = totp.value = ''
  await cloud.clear_cache()
}
async function run(label: string, action: (signal: AbortSignal) => Promise<void>) {
  if (busy.value) return
  message.value = ''
  busy.value = label
  controller = new AbortController()
  try {
    await action(controller.signal)
  } catch (e) {
    if (profile.value && cloud.expired(e)) await reset().catch(() => {})
    message.value = controller.signal.aborted
      ? '已取消云端读取'
      : e instanceof TypeError
        ? '连接失败，请检查网络后重试'
        : e instanceof Error
          ? e.message
          : '操作失败，请重试'
  } finally {
    busy.value = ''
    controller = undefined
  }
}
async function load(signal: AbortSignal) {
  const id = account.value
  if (!profile.value?.ownedAccountIds.includes(id) || !/^\d{1,12}$/.test(id)) return
  const [list, dossier] = await Promise.all([
    cloud.list_months(id, signal),
    cloud.download(id, 'dossier', signal),
  ])
  months.value = list
  const selected =
    scope.value === 'recent'
      ? list.slice(0, 2)
      : scope.value === 'all'
        ? list
        : list.filter((m) => m === scope.value)
  const entries: Entry[] = dossier ? [dossier] : []
  let missing_full = false
  if (full.value) {
    try {
      const metadata = await cloud.download(id, 'dossier_full', signal)
      if (metadata) entries.push(metadata)
      else missing_full = true
    } catch (e) {
      if (signal.aborted || cloud.expired(e)) throw e
      missing_full = true
    }
  }
  for (const [i, month] of selected.entries()) {
    busy.value = '读取 ' + month + ' · ' + (i + 1) + ' / ' + selected.length
    const item = await cloud.download(id, 'bundle', signal, month)
    if (!item) throw Error('月归档尚未就绪，请稍后刷新')
    entries.push(item)
  }
  if (!entries.length) throw Error('还没有云端战绩，请在插件设置中检查同步')
  signal.throwIfAborted()
  await store.load(entries, id)
  message.value = selected.length
    ? '已读取 ' +
      selected.length +
      ' 个月的归档。云端每 5 分钟归档一次，刚结束的战斗请在归档后点击「刷新云端」。'
    : '已读取生涯档案，暂未找到月度流水。历史战斗请在插件设置中选择「补传历史战绩」。若刚完成上报，请等待云端归档后点击「刷新云端」。'
  if (missing_full) message.value += ' · 完整档案暂不可用，已使用国服车型表。'
}
async function connect(data: cloud.Profile | undefined, signal: AbortSignal) {
  if (!data) return
  profile.value = data
  expanded.value = false
  account.value = data.accountId || data.ownedAccountIds[0] || ''
  bound.value = data.profile?.maskedEmail || ''
  if (login.value && typeof route.query.players === 'string') {
    const id = route.query.players
    await router.replace({
      name: 'players',
      params: { player_id: /^\d{1,12}$/.test(id) ? id : '' },
      query: typeof route.query.q === 'string' && route.query.q ? { q: route.query.q.slice(0, 64) } : {},
    })
  }
  if (browsing.value) return
  if (!account.value) {
    message.value = '该邮箱尚未绑定游戏账号'
    return
  }
  await load(signal)
}
let disposed = false
onMounted(async () => {
  await run('正在检查登录状态', async (signal) => {
    const data = await cloud.start()
    if (!signal.aborted) await connect(data, signal)
  })
  if (!disposed) emit('ready', true)
})
onBeforeUnmount(() => {
  disposed = true
  controller?.abort()
  emit('ready', false)
})
watch(browsing, (current, previous) => {
  if (
    previous &&
    !current &&
    !store.account &&
    account.value &&
    !login.value &&
    !store.busy &&
    ['/', '/overview', '/vehicles', '/maps', '/records', '/economy'].includes(route.path)
  ) {
    run('读取云端战绩', load)
  }
})
function switch_account() {
  if (store.cloud_id) store.clear()
  scope.value = 'recent'
  full.value = true
  months.value = []
  run('切换账号', load)
}
function send() {
  run('发送中', async () => {
    await cloud.email_code(email.value, !!profile.value)
    message.value = '已发送验证码，请查收邮件'
  })
}
function submit() {
  run('验证中', async (signal) => {
    const result = await cloud.email_access(email.value, code.value, totp.value, !!profile.value)
    code.value = totp.value = ''
    if ('maskedEmail' in result) {
      bound.value = result.maskedEmail
      expanded.value = false
      message.value = '邮箱已绑定，下次可直接用邮箱登录'
    } else await connect(result, signal)
  })
}
function clear_cache() {
  run('正在清除', async () => {
    await cloud.clear_cache()
    message.value = '已清除本机月份缓存'
  })
}
function sign_out() {
  run('正在退出', async () => {
    await cloud.logout()
    await reset()
    message.value = '已退出并清除云端月份缓存'
  })
}
watch(
  () => store.detail,
  (detail) => {
    const owner = store.cloud_id
    if (!owner || !detail || !detail.notice.startsWith('未导入') || busy.value) return
    run('读取单场结算', async (signal) => {
      const raw = await cloud.download(owner, 'raw', signal, detail.row.id)
      if (raw && store.cloud_id === owner) store.attach_raw(raw.file, detail.row.id)
      else message.value = '云端暂无这场战斗的完整结算'
    })
  },
)
</script>
<template>
  <section
    v-if="!browsing && (login || profile || busy || message)"
    class="cloud-box"
    :class="{ login }"
    aria-label="云端战绩"
  >
    <div v-if="login" class="login-title">
      <div class="eyebrow">履迹 · 云端战绩</div>
      <h1>{{ profile ? '已登录' : '邮箱登录' }}</h1>
      <p v-if="!profile">使用已绑定的邮箱接收验证码，登录后自动读取最近两个月的战绩。</p>
      <router-link v-else-if="store.cloud_id" to="/overview">返回战绩总览 →</router-link>
    </div>
    <div v-if="profile" class="cloud-line toolbar">
      <b><cloud-icon />{{ store.cloud_id ? '云端战绩' : '已登录' }}</b>
      <select
        v-if="profile.ownedAccountIds.length"
        v-model="account"
        aria-label="云端账号"
        :disabled="!!busy || store.busy"
        @change="switch_account"
      >
        <option v-for="id in profile.ownedAccountIds" :key="id" :value="id">国服 {{ id }}</option>
      </select>
      <select
        v-if="months.length"
        v-model="scope"
        aria-label="归档月份"
        :disabled="!!busy || store.busy"
        @change="run('读取归档', load)"
      >
        <option value="recent">最近两个月</option>
        <option value="all">全部历史</option>
        <option v-for="m in months" :key="m">{{ m }}</option>
      </select>
      <label v-if="account"
        ><input
          style="width: auto"
          type="checkbox"
          v-model="full"
          :disabled="!!busy || store.busy"
          @change="run('读取档案', load)"
        />
        完整车辆档案</label
      >
      <button
        v-if="account"
        class="secondary"
        :disabled="!!busy || store.busy"
        @click="run('刷新云端', load)"
      >
        <refresh-cw />刷新云端
      </button>
      <component :is="action_list" label="账号管理" class="account-actions">
        <template #icon><circle-user-round /></template>
        <router-link v-if="account" :to="'/players/' + account"
          ><circle-user-round />我的账号主页</router-link
        >
        <div class="identity">
          {{ bound || (profile.loginSource === 'plugin_ticket' ? '插件登录' : '邮箱登录') }}
        </div>
        <hr />
        <button
          v-if="!bound && profile.loginSource === 'plugin_ticket'"
          :disabled="!!busy || store.busy"
          @click="expanded = !expanded"
        >
          <mail />{{ expanded ? '收起绑定表单' : '绑定邮箱' }}
        </button>
        <button :disabled="!!busy || store.busy" @click="clear_cache"><trash-2 />清除缓存</button>
        <button :disabled="!!busy || store.busy" @click="sign_out"><log-out />退出登录</button>
      </component>
    </div>
    <form v-if="profile ? expanded : login" class="email-form" @submit.prevent="submit">
      <div v-if="profile" class="binding-title">
        <b>绑定邮箱</b>
        <button type="button" :disabled="!!busy" @click="expanded = false">取消</button>
      </div>
      <input
        v-model.trim="email"
        aria-label="邮箱"
        type="email"
        autocomplete="email"
        required
        placeholder="邮箱地址"
      />
      <button type="button" class="secondary" :disabled="!!busy || !email" @click="send">发送验证码</button>
      <input
        v-model.trim="code"
        aria-label="邮箱验证码"
        inputmode="numeric"
        autocomplete="one-time-code"
        pattern="[0-9]{6}"
        required
        placeholder="6 位邮箱验证码"
      />
      <input
        v-if="!profile"
        v-model.trim="totp"
        inputmode="numeric"
        aria-label="动态口令"
        placeholder="动态口令（已启用时）"
      />
      <button class="primary" :disabled="!!busy">
        {{ profile ? '确认绑定' : '登录' }}
      </button>
    </form>
    <div v-if="busy || message" class="cloud-line" aria-live="polite">
      {{ busy || message
      }}<button v-if="busy && profile && !busy.includes('退出')" @click="controller?.abort()">取消读取</button
      ><button v-if="!busy" @click="message = ''">关闭</button>
    </div>
    <div v-if="login && !profile" class="plugin-help">
      <h3><cloud-icon />首次登录请从游戏进入</h3>
      <p>在「履迹 · 战绩助手」中开启云端上报，点击「一键登录」，再在网页绑定邮箱。</p>
      <router-link to="/plugin">查看插件安装指南 →</router-link>
    </div>
  </section>
</template>
<style scoped>
.cloud-box {
  margin: 0 auto 20px;
  padding: 14px 18px;
  border: 1px solid var(--line);
  background: var(--panel);
  border-radius: 12px;
  font-size: 14px;
}
.cloud-line {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.cloud-line + .cloud-line {
  margin-top: 12px;
  border-top: 1px solid var(--line);
  padding-top: 12px;
}
.toolbar b,
.toolbar label,
.binding-title {
  display: flex;
  align-items: center;
  gap: 6px;
}
.binding-title {
  justify-content: space-between;
}
.account-actions {
  margin-left: auto;
}
.identity {
  padding: 8px 10px;
  overflow-wrap: anywhere;
}
.toolbar b svg {
  color: var(--gold);
}
.login {
  max-width: 480px;
  margin: clamp(12px, 5vh, 56px) auto;
  padding: clamp(18px, 4vw, 36px);
}
.login-title,
.email-form {
  margin-bottom: 20px;
}
.login a,
.plugin-help svg {
  color: var(--gold);
}
.email-form {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px 8px;
  max-width: 440px;
  margin-top: 18px;
}
.email-form input {
  min-width: 0;
  width: 100%;
  padding: 10px 12px;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: 6px;
  font-size: 16px;
}
.email-form input:focus {
  outline: 1px solid var(--gold);
}
.email-form > :is(.binding-title, input[inputmode], .primary) {
  grid-column: 1 / -1;
}
.plugin-help {
  border-top: 1px solid var(--line);
  padding-top: 20px;
  margin-top: 20px;
}
.plugin-help p {
  margin-bottom: 8px;
}
.cloud-line select {
  max-width: 100%;
}

.cloud-box {
  container-type: inline-size;
}
@container (max-width: 720px) {
  .toolbar {
    display: grid;
    gap: 10px 6px;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .account-actions {
    grid-area: 1 / 2;
  }
  .toolbar select,
  .toolbar label,
  .toolbar button {
    font-size: 13px;
  }
  .toolbar select {
    width: 100%;
    padding: 0 3px;
  }
  .toolbar .secondary {
    padding-inline: 4px;
  }
}
</style>
