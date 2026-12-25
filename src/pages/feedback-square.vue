<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  ArrowLeft,
  ThumbsUp,
  MessageCircle,
  Plus,
  Search as SearchIcon,
  ExternalLink,
  Copy,
  Send,
  RefreshCw,
  MessagesSquare,
} from 'lucide-vue-next'
import { feedback_write } from '../data/cloud'

interface Reply {
  id: string
  body: string
  official: boolean
  createdAt: string
}
interface Suggestion {
  id: string
  title: string
  category: string
  body: string
  state: string
  createdAt: string
  issue: number | null
  likes: number
  comments: number
  discussion?: Reply[]
}
interface Result {
  item: Suggestion
  items: Suggestion[]
  email: boolean
  readonly: boolean
  issueSync: boolean
  confirmation: boolean
}
const states: Record<string, string> = {
  feedback: '待评估',
  accepted: '已采纳',
  'in-progress': '开发中',
  completed: '已上线',
  duplicate: '重复建议',
  wontfix: '暂不考虑',
  closed: '已关闭',
}
const repo = 'https://github.com/CNBroderick/bklab-wot-stats-feedback'
const sorts = ['综合推荐', '最新发布', '最多点赞', '最多评论']
const route = useRoute(),
  router = useRouter()
const items = ref<Suggestion[]>([]),
  detail = ref<Suggestion>()
const search = ref(''),
  state = ref(''),
  order = ref(0)
const composing = ref(false),
  busy = ref(false),
  loading = ref(false)
const error = ref(''),
  notice = ref(''),
  email_ready = ref(false),
  issue_sync = ref(false),
  locked = ref(true)
const title = ref(''),
  body = ref(''),
  category = ref('网站'),
  email = ref(''),
  contact = ref(false),
  subscribe = ref(false)
const comment = ref(''),
  subscription = ref<{ action: string; token: string; id: string }>()
const path_id = computed(() => String(route.params.suggestion || ''))
const uid = () => crypto.randomUUID().replaceAll('-', '')
const clock = ref(Date.now())
const local_time = (s: string) =>
  new Date(Date.parse(s) + 28800000).toISOString().slice(0, 16).replace('T', ' ')
function rank(item: Suggestion) {
  if (order.value === 1) return Date.parse(item.createdAt)
  if (order.value === 2) return item.likes
  if (order.value === 3) return item.comments
  const hours = Math.max(0, clock.value - Date.parse(item.createdAt)) / 3600000
  return (
    60 * 2 ** (-hours / 48) +
    (25 * item.likes) / (20 + item.likes) +
    (15 * item.comments) / (5 + item.comments)
  )
}
const visible = computed(() =>
  items.value
    .filter(
      (item) =>
        (!state.value || item.state === state.value) &&
        (item.title + ' ' + item.body + ' ' + item.category)
          .toLowerCase()
          .includes(search.value.trim().toLowerCase()),
    )
    .sort((a, b) => rank(b) - rank(a) || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id)),
)
let serial = 0
async function load() {
  const call_id = ++serial
  const id = path_id.value
  error.value = ''
  loading.value = true
  try {
    const response = await fetch(
      'https://wot-api.ly.run/v1/feedback' + (id ? '?id=' + encodeURIComponent(id) : ''),
      {
        credentials: 'omit',
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
      },
    )
    const data = await response.json()
    if (call_id !== serial) return
    if (!response.ok) throw Error(data.error?.message || '暂时无法读取建议')
    const result = data as Result
    email_ready.value = result.email
    issue_sync.value = result.issueSync
    locked.value = result.readonly
    if (id) detail.value = result.item
    else items.value = result.items
    clock.value = Date.now()
  } catch (e) {
    if (call_id === serial) error.value = e instanceof Error ? e.message : '读取失败，请重试'
  } finally {
    if (call_id === serial) loading.value = false
  }
}
watch(
  path_id,
  (id) => {
    comment.value = ''
    detail.value = undefined
    composing.value = false
    notice.value = ''
    const match = location.hash.match(/^#(confirm|unsubscribe)=([a-f0-9]{64})$/)
    subscription.value = match && id ? { id, action: match[1]!, token: match[2]! } : undefined
    if (match) history.replaceState(history.state, '', location.pathname)
    void load()
  },
  { immediate: true },
)
async function run(task: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = notice.value = ''
  try {
    await task()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '操作失败，请重试'
  } finally {
    busy.value = false
  }
}
let request_id = '',
  previous = ''
function submit() {
  return run(async () => {
    const fields = {
      title: title.value.trim(),
      body: body.value.trim(),
      category: category.value,
      ...(email_ready.value && email.value.trim()
        ? {
            email: email.value.trim(),
            subscribe: subscribe.value,
            contact: contact.value,
          }
        : {}),
    }
    const draft = JSON.stringify(fields)
    if (previous !== draft) {
      request_id = uid()
      previous = draft
    }
    const data = await feedback_write<Result>('submit', {
      ...fields,
      requestId: request_id,
    })
    const mail = fields.email ? (data.confirmation ? ' 请查收确认邮件。' : ' 邮件尚未确认送达。') : ''
    previous = title.value = body.value = email.value = ''
    contact.value = subscribe.value = false
    await router.push('/feedback/' + data.item.id)
    detail.value = data.item
    notice.value = '已收到你的建议。' + mail
  })
}
function like(item: Suggestion) {
  return run(async () => {
    const result = await feedback_write<{ added: boolean }>('like', {
      id: item.id,
      requestId: uid(),
    })
    if (result.added) item.likes++
  })
}
function reply(item: Suggestion) {
  return run(async () => {
    const id = uid(),
      message = comment.value.trim()
    const result = await feedback_write<{ added: boolean; createdAt: string }>('comment', {
      id: item.id,
      requestId: id,
      body: message,
    })
    if (result.added) {
      item.comments++
      item.discussion?.unshift({
        id,
        body: message,
        createdAt: result.createdAt,
        official: false,
      })
    }
    comment.value = ''
  })
}
function update_subscription() {
  return run(async () => {
    const command = subscription.value!
    await feedback_write('subscription', command)
    notice.value =
      command.action === 'confirm' ? '已确认订阅，官方回复及进展将通过邮件通知你。' : '已取消订阅。'
    subscription.value = undefined
  })
}
function copy_link() {
  return run(async () => {
    await navigator.clipboard.writeText(location.origin + '/feedback/' + path_id.value)
    notice.value = '建议链接已复制'
  })
}
</script>

<template>
  <section class="square">
    <div class="heading">
      <div>
        <div class="eyebrow">履迹社区</div>
        <h1>建议广场</h1>
        <p>匿名提交网站、战绩分析或插件建议，为想要的功能点赞或评论，查看官方回复和处理进度。</p>
      </div>
      <button
        v-if="!path_id && !composing"
        class="primary"
        :disabled="locked || loading"
        @click="composing = true"
      >
        <plus />提建议
      </button>
      <router-link v-else-if="path_id" class="back" to="/feedback"><arrow-left />全部建议</router-link>
    </div>
    <div v-if="subscription" class="panel line">
      <strong>{{
        subscription.action === 'confirm' ? '接收官方回复和开发进展邮件？' : '停止接收这条建议的通知？'
      }}</strong>
      <button class="primary" :disabled="busy" @click="update_subscription">
        {{ subscription.action === 'confirm' ? '确认订阅' : '确认退订' }}
      </button>
    </div>
    <p v-if="notice" class="success" role="status">{{ notice }}</p>
    <div v-if="error" role="alert" class="problem line">
      {{ error }}
      <button v-if="!composing" @click="load"><refresh-cw />重新加载</button>
    </div>
    <div v-if="!loading && error && locked && !items.length && !detail" class="panel">
      <h2>暂时无法使用匿名反馈</h2>
      <p>也可以通过 GitHub 提交，届时会显示你的 GitHub 身份。</p>
      <a :href="repo + '/issues/new/choose'" target="_blank" rel="noopener noreferrer">在 GitHub 提交 <external-link /></a>
    </div>
    <form v-if="composing" class="panel compose" @submit.prevent="submit">
      <h2>匿名提交建议</h2>
      <p>标题和内容将公开展示并可同步至 GitHub。请勿填写联系方式、游戏账号或登录凭证。</p>
      <div class="fields">
        <label
          >分类<select v-model="category">
            <option v-for="label in ['网站', '插件', '战绩分析', '其他']" :key="label">
              {{ label }}
            </option>
          </select></label
        >
        <label
          >建议标题<input
            v-model="title"
            required
            minlength="2"
            maxlength="80"
            placeholder="用一句话概括你的想法"
        /></label>
      </div>
      <label
        >建议内容<textarea
          v-model="body"
          rows="5"
          required
          minlength="5"
          maxlength="2000"
          placeholder="你遇到了什么情况？希望如何改进？"
        />
      </label>
      <template v-if="email_ready">
        <label
          >回复邮箱（选填）<input
            v-model="email"
            type="email"
            maxlength="254"
            placeholder="仅用于接收通知，不会公开"
        /></label>
        <template v-if="email.trim()">
          <label class="check"
            ><input
              v-model="subscribe"
              type="checkbox"
              required
            />我同意通过邮件确认订阅，接收官方回复和开发进展</label
          >
          <label class="check"
            ><input v-model="contact" type="checkbox" />也允许开发者通过此邮箱联系我（选填）</label
          >
        </template>
      </template>
      <div class="line end">
        <button type="button" class="secondary" :disabled="busy" @click="composing = false">取消</button>
        <button class="primary" :disabled="busy || locked">
          <send />{{ busy ? '正在提交…' : '提交建议' }}
        </button>
      </div>
    </form>
    <template v-else-if="!path_id">
      <div class="tools">
        <div class="search">
          <search-icon /><input v-model="search" type="search" placeholder="搜索建议" aria-label="搜索建议" />
        </div>
        <select v-model="state" aria-label="处理状态">
          <option value="">全部状态</option>
          <option v-for="(label, key) in states" :key="key" :value="key">
            {{ label }}
          </option>
        </select>
        <button class="secondary" :disabled="loading || busy" aria-label="刷新建议" @click="load">
          <refresh-cw />
        </button>
      </div>
      <div class="sorts">
        <button v-for="(label, i) in sorts" :key="label" :aria-pressed="order === i" @click="order = i">
          {{ label }}
        </button>
      </div>
      <p v-if="locked && !loading && !error">当前仅开放浏览</p>
      <div v-if="!visible.length && !loading && !error" class="empty panel">
        <messages-square />
        <h2>{{ items.length ? '没有符合条件的建议' : '还没有公开建议' }}</h2>
        <button v-if="items.length" class="secondary" @click="state = search = ''">清除筛选</button>
        <p v-else>网站、插件或战绩分析，哪里还能更好用？</p>
      </div>
      <article v-for="item in visible" :key="item.id" class="entry">
        <button
          class="vote"
          :disabled="busy || locked"
          :aria-label="'点赞 ' + item.title"
          @click="like(item)"
        >
          <thumbs-up />{{ item.likes }}
        </button>
        <router-link class="idea-summary" :to="'/feedback/' + item.id">
          <div class="meta">
            <b>{{ states[item.state] }}</b> {{ item.category }} ·
            {{ local_time(item.createdAt) }}
            <span><message-circle />{{ item.comments }}</span>
          </div>
          <h2>{{ item.title }}</h2>
          <p>{{ item.body }}</p>
        </router-link>
      </article>
    </template>
    <template v-else-if="detail">
      <article class="panel">
        <div class="meta">
          <b>{{ states[detail.state] }}</b> {{ detail.category }} · {{ local_time(detail.createdAt) }} · #{{
            detail.id.slice(0, 8)
          }}
        </div>
        <h1>{{ detail.title }}</h1>
        <div class="prose-text">{{ detail.body }}</div>
        <div class="line">
          <button class="secondary" :disabled="busy || locked" @click="like(detail)">
            <thumbs-up />点赞 {{ detail.likes }}
          </button>
          <button class="secondary" @click="copy_link"><copy />分享链接</button>
          <a
            v-if="detail.issue"
            :href="repo + '/issues/' + detail.issue"
            target="_blank"
            rel="noopener noreferrer"
            >GitHub Issue #{{ detail.issue }} <external-link
          /></a>
          <span v-else>{{ issue_sync ? 'GitHub 同步中 · 稍后刷新查看链接' : '已在官网收录 · GitHub 待同步' }}</span>
          <button aria-label="刷新建议" :disabled="loading || busy" @click="load">
            <refresh-cw />
          </button>
        </div>
      </article>
      <h2>讨论 · {{ detail.comments }} 条匿名评论</h2>
      <form v-if="!locked" class="compose panel" @submit.prevent="reply(detail)">
        <textarea
          v-model="comment"
          aria-label="匿名评论"
          required
          maxlength="500"
          rows="3"
          placeholder="补充你的使用场景，评论将公开展示，请勿留下个人信息。"
        />
        <button class="primary" :disabled="busy || !comment.trim()">发布评论</button>
      </form>
      <div v-for="row in detail.discussion" :key="String(row.official) + row.id" class="entry">
        <div>
          <div class="meta">
            <b v-if="row.official">官方回复</b><span v-else>匿名玩家</span>{{ local_time(row.createdAt) }}
          </div>
          <div class="prose-text">{{ row.body }}</div>
        </div>
      </div>
    </template>
    <p v-if="loading" role="status">正在读取建议…</p>
    <div class="foot line">
      时间均为 UTC+08:00 · 排行约每 5 分钟更新
      <a :href="repo + '/issues'" target="_blank" rel="noopener noreferrer">公开反馈仓库 <external-link /></a>
    </div>
  </section>
</template>
<style scoped>
@reference "@/app/styles/main.css";
.square {
  max-width: 990px;
  margin: auto;
  overflow-wrap: anywhere;
}
.heading,
.tools,
.line,
.meta,
.sorts,
.square a:not(.idea-summary),
.check,
.meta span {
  @apply flex items-center;
  gap: 12px;
  flex-wrap: wrap;
}
.heading,
.foot {
  justify-content: space-between;
}
.heading {
  margin-bottom: 25px;
}
.square p,
.meta,
.line,
.foot,
.sorts button {
  color: var(--mute);
  font-size: 14px;
}
.square h2 {
  font-size: 18px;
  font-weight: 650;
  line-height: 1.5;
}
.square a:not(.idea-summary),
.meta b,
.sorts button[aria-pressed='true'],
.sorts button:hover {
  color: var(--gold);
}
.tools {
  flex-wrap: nowrap;
  gap: 8px;
}
.search {
  position: relative;
  min-width: 0;
  flex: 1;
}
.search svg {
  position: absolute;
  left: 12px;
  top: 11px;
  color: var(--mute);
}
.square input:not([type='checkbox']),
.square textarea,
.square select {
  padding: 8px 12px;
  border: 1px solid var(--line);
  background: var(--panel);
  border-radius: 7px;
  color: inherit;
  min-width: 0;
  font-size: 14px;
}
.square input:not([type='checkbox']),
.square textarea {
  width: 100%;
  display: block;
}
.square .search input:not([type='checkbox']) {
  padding-left: 38px;
}
.sorts {
  gap: 22px;
  margin-top: 18px;
  border-bottom: 1px solid var(--line);
}
.sorts button {
  padding: 10px 0;
  border-bottom: 2px solid transparent;
}
.sorts button[aria-pressed='true'] {
  border-color: var(--gold);
  font-weight: 600;
}
.entry {
  display: flex;
  align-items: flex-start;
  gap: 20px;
  padding: 22px 0;
  border-bottom: 1px solid var(--line);
}
.vote {
  flex-direction: column;
  gap: 4px;
  min-width: 58px;
  padding: 12px 7px;
  border-radius: 9px;
  background: var(--panel);
  border: 1px solid var(--line);
  color: var(--gold);
  font-weight: 600;
}
.idea-summary {
  min-width: 0;
  flex: 1;
}
.idea-summary p {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.idea-summary h2 {
  margin: 6px 0;
}
.meta {
  font-size: 13px;
  gap: 10px;
}
.meta span {
  gap: 6px;
}
.idea-summary .meta span {
  margin-left: auto;
}
.meta b {
  padding: 2px 8px;
  background: color-mix(in srgb, var(--gold) 10%, transparent);
  border-radius: 5px;
}
.compose {
  display: grid;
  gap: 16px;
}
.compose label:not(.check) {
  display: grid;
  gap: 6px;
  font-size: 14px;
}
.fields {
  display: grid;
  grid-template-columns: 150px 1fr;
  gap: 14px;
}
.fields select {
  width: 100%;
  height: 100%;
}
.end {
  justify-content: flex-end;
}
.check {
  font-size: 14px;
  display: flex;
  flex-wrap: nowrap;
}
.check input {
  accent-color: var(--gold);
}
.prose-text {
  white-space: pre-wrap;
  margin: 15px 0 26px;
  line-height: 1.85;
}
.foot {
  margin-top: 24px;
  font-size: 13px;
}
.square .success,
.problem {
  padding: 14px 0;
  color: var(--gold);
}
.empty {
  display: grid;
  place-items: center;
  text-align: center;
  gap: 10px;
  padding: 52px 12px;
}
.empty svg {
  width: 38px;
  height: 38px;
  color: var(--gold);
}
@media (max-width: 600px) {
  .fields {
    grid-template-columns: minmax(0, 1fr);
  }
  .entry {
    gap: 10px;
  }
  .vote {
    min-width: 44px;
  }
  .sorts {
    justify-content: space-between;
    gap: 4px;
  }
  .sorts button {
    font-size: 13px;
  }
  .square h1 {
    font-size: 24px;
  }
  .meta {
    font-size: 12px;
    gap: 6px;
  }
  .square .panel {
    padding: 16px;
  }
  .tools button {
    padding: 7px;
  }
}
</style>
