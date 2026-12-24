<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { Cloud, RefreshCw } from 'lucide-vue-next'
import * as cloud from '../data/cloud'
import type { Entry } from '../data/import'
import { use_stats } from '../app/store'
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
    ? '已读取 ' + selected.length + ' 个月的归档。云端每 5 分钟归档一次，刚结束的战斗请在归档后点击「刷新云端」。'
    : '已读取生涯档案，暂未找到月度流水。历史战斗请在插件设置中选择「补传历史战绩」。若刚完成上报，请等待云端归档后点击「刷新云端」。'
  if (missing_full) message.value += ' · 完整档案暂不可用，已使用国服车型表。'
}
async function connect(data: cloud.Profile | undefined, signal: AbortSignal) {
  if (!data) return
  profile.value = data
  expanded.value = false
  account.value = data.accountId || data.ownedAccountIds[0] || ''
  bound.value = data.profile?.maskedEmail || ''
  if (!account.value) {
    message.value = '该邮箱尚未绑定游戏账号'
    return
  }
  await load(signal)
}
onMounted(() => run('正在检查登录状态', async (signal) => connect(await cloud.start(), signal)))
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
  <section class="cloud-box" aria-label="云端战绩">
    <div class="cloud-line">
      <cloud />
      <template v-if="profile">
        <b>{{ store.cloud_id ? '云端战绩' : '已登录' }} · {{ bound || '插件登录' }}</b>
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
        <label
          ><input
            style="width: auto"
            type="checkbox"
            v-model="full"
            :disabled="!!busy || store.busy"
            @change="run('读取档案', load)"
          />
          完整车辆档案</label
        >
        <button class="secondary" :disabled="!!busy || store.busy" @click="run('刷新云端', load)">
          <refresh-cw />刷新云端
        </button>
        <button v-if="!bound && profile.loginSource === 'plugin_ticket'" @click="expanded = !expanded">
          绑定邮箱
        </button>
        <button
          :disabled="!!busy || store.busy"
          @click="
            run('正在清除', async () => {
              await cloud.clear_cache()
              message = '已清除本机月份缓存'
            })
          "
        >
          清除缓存
        </button>
        <button :disabled="!!busy || store.busy" @click="sign_out">退出登录</button>
      </template>
      <template v-else>
        <b>云端战绩</b><span class="guide">在「履迹 · 战绩助手」中开启云端上报，点击「一键登录」</span>
        <button class="secondary" @click="expanded = !expanded">
          {{ expanded ? '收起' : '邮箱登录' }}
        </button>
      </template>
    </div>
    <form v-if="expanded" class="cloud-line" @submit.prevent="submit">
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
.cloud-line > svg {
  color: var(--gold);
}
.guide {
  color: var(--mute);
  flex: 1;
}
.cloud-line input {
  width: 180px;
  max-width: 100%;
}
@media (max-width: 640px) {
  .guide {
    order: 3;
    flex-basis: 100%;
    font-size: 12px;
  }
  .cloud-line {
    gap: 8px;
  }
}
</style>
