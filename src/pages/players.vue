<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Search as SearchIcon, ChevronRight, Link2, Shield, ArrowLeft } from 'lucide-vue-next'
import { lookup_players, expired } from '../data/cloud'

interface Identity {
  accountId: string
  playerName: string | null
  owner: boolean
  visibility: 'private' | 'summary' | 'public'
}
interface Player extends Identity {
  updatedAt: string | null
  career: Record<string, number | null>
}
const props = defineProps<{ signed_in: boolean; ready: boolean }>()
const route = useRoute(),
  router = useRouter()
const id = computed(() => String(route.params.player_id || ''))
const query = computed(() => (typeof route.query.q === 'string' ? route.query.q.trim() : ''))
const input = ref(''),
  notice = ref(''),
  copied = ref('')
const rows = ref<Identity[]>([]),
  player = ref<Player>()
const loading = ref(false),
  retry = ref(0)
const labels = { private: '仅自己可见', summary: '仅汇总', public: '公开' }
function search() {
  const q = input.value.trim()
  if (!q) return
  if (!id.value && query.value === q) retry.value++
  else router.push({ path: '/players', query: { q } })
}
watch(
  [id, query, () => props.signed_in, () => props.ready, retry],
  async (_, __, cleanup) => {
    if (route.name !== 'players') return
    input.value = query.value
    player.value = undefined
    rows.value = []
    notice.value = copied.value = ''
    loading.value = false
    if (!id.value && !query.value) return
    if ((id.value && !/^\d{1,12}$/.test(id.value)) || query.value.length > 64) {
      notice.value = '请输入有效的昵称或账号 ID'
      return
    }
    loading.value = true
    if (!props.ready) return
    const controller = new AbortController()
    cleanup(() => controller.abort())
    try {
      if (id.value) {
        const result = await lookup_players<{ player: Player }>(
          { accountId: id.value },
          props.signed_in,
          controller.signal,
        )
        if (!controller.signal.aborted) player.value = result.player
      } else {
        const result = await lookup_players<{ items: Identity[] }>(
          { q: query.value },
          props.signed_in,
          controller.signal,
        )
        if (!controller.signal.aborted) rows.value = result.items
      }
    } catch (error) {
      if (!controller.signal.aborted)
        notice.value = expired(error)
          ? '登录已过期，请重新登录'
          : error instanceof Error && error.message === '账号不存在或当前不可见'
            ? error.message
            : '查询失败，请稍后重试'
    } finally {
      if (!controller.signal.aborted) loading.value = false
    }
  },
  { immediate: true },
)
function number(value: number | null | undefined) {
  return value == null ? '—' : value.toLocaleString('zh-CN')
}
const metrics = computed(() => {
  const stats = player.value?.career
  if (!stats) return []
  const total = stats.totalBattles
  const ratio = (value: number | null, percent = false) =>
    !total || value == null
      ? '—'
      : percent
        ? ((100 * value) / total).toFixed(2) + '%'
        : number(Math.round(value / total))
  return [
    ['生涯场次', number(total)],
    ['胜率', ratio(stats.wins, true)],
    ['场均伤害', ratio(stats.damageDealt)],
    ['WTR', number(stats.wtr)],
    ['场均协助', ratio(stats.damageAssisted)],
    ['场均经验', ratio(stats.xp)],
    ['存活率', ratio(stats.survivedBattles, true)],
    ['击毁总数', number(stats.frags)],
  ]
})
async function copy_link() {
  const url = new URL(route.path, location.origin).href
  try {
    await navigator.clipboard.writeText(url)
    copied.value = '已复制主页链接'
  } catch {
    copied.value = url
  }
}
</script>
<template>
  <div class="directory">
    <div class="eyebrow">360 国服 · 云端战绩</div>
    <h1>{{ id ? '账号主页' : '搜索账号' }}</h1>
    <form role="search" @submit.prevent="search">
      <input
        v-model="input"
        type="search"
        maxlength="64"
        placeholder="游戏昵称或完整账号 ID"
        aria-label="游戏昵称或账号 ID"
      />
      <button class="primary" :disabled="!input.trim()"><search-icon />搜索</button>
    </form>
    <p v-if="!id">
      {{
        signed_in ? '可查询本人、公开和仅汇总账号。' : '游客可查询公开账号。登录后还可查看本人和仅汇总账号。'
      }}支持昵称片段，最多显示 12 条。
    </p>
    <p v-if="player?.visibility === 'summary'">此账号仅向已登录用户展示汇总战绩。</p>
    <router-link v-if="id && query" class="back" :to="{ path: '/players', query: { q: query } }"
      ><arrow-left />返回搜索结果</router-link
    >
    <div aria-live="polite">
      <p v-if="loading">正在查询…</p>
      <p v-else-if="notice">{{ notice }} <button @click="retry++">重试</button></p>
      <article v-else-if="player">
        <div class="identity">
          <shield />
          <div>
            <h2>{{ player.playerName || '国服车长' }}</h2>
            <p>
              ID {{ player.accountId }} · {{ labels[player.visibility] }} {{ player.owner ? '· 本人' : '' }}
            </p>
          </div>
          <button v-if="player.visibility !== 'private'" class="secondary" @click="copy_link">
            <link-2 />复制主页链接
          </button>
        </div>
        <p v-if="copied">{{ copied }}</p>
        <dl>
          <div v-for="[title, value] in metrics" :key="title">
            <dt>{{ title }}</dt>
            <dd>{{ value }}</dd>
          </div>
        </dl>
        <p>
          胜 / 负 / 平　{{ number(player.career.wins) }} / {{ number(player.career.losses) }} /
          {{ number(player.career.draws) }}
        </p>
        <p v-if="player.updatedAt">
          档案同步于
          {{ new Date(player.updatedAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }) }}（北京时间）
        </p>
      </article>
      <template v-else-if="query">
        <p v-if="!rows.length">未找到可见账号，请核对昵称或 ID。新同步的昵称需等待归档。</p>
        <router-link
          v-for="row in rows"
          :key="row.accountId"
          class="result"
          :to="{ path: '/players/' + row.accountId, query: { q: query } }"
        >
          <shield />
          <div>
            <b>{{ row.playerName || '国服车长' }}</b>
            <p>ID {{ row.accountId }}</p>
          </div>
          <small>{{ row.owner ? '本人 · ' : '' }}{{ labels[row.visibility] }}</small
          ><chevron-right />
        </router-link>
      </template>
      <p v-else>仅收录已同步到履迹的游戏账号。可在游戏内「履迹 · 战绩助手」设置对外可见性。</p>
    </div>
  </div>
</template>
<style scoped>
.directory {
  max-width: 900px;
  margin: 24px auto;
  overflow-wrap: anywhere;
}
form,
.identity,
.result,
.back {
  display: flex;
  align-items: center;
  gap: 12px;
}
form {
  margin: 24px 0 12px;
}
input {
  flex: 1;
  min-width: 0;
  background: var(--panel);
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid var(--line);
  font-size: 16px;
}
.primary {
  min-height: 46px;
}
.back,
[aria-live] {
  margin-top: 22px;
}
.back,
.result svg,
.identity > svg,
dd,
p button {
  color: var(--gold);
}
article,
.result {
  padding: clamp(14px, 3vw, 26px);
  border-radius: 12px;
  border: 1px solid var(--line);
  background: var(--panel);
}
.result {
  margin-bottom: 10px;
  padding-block: 14px;
}
.result:hover {
  border-color: var(--gold);
}
.result small,
.identity button {
  margin-left: auto;
  flex-shrink: 0;
}
.result p {
  margin: 0;
}
.identity {
  flex-wrap: wrap;
}
.identity > svg {
  width: 36px;
  height: 36px;
}
dl {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px;
  padding: 22px 0;
  margin: 20px 0;
  border-block: 1px solid var(--line);
}
dt,
small {
  color: var(--mute);
  font-size: 13px;
}
dd {
  font-size: clamp(19px, 2vw, 26px);
  font-weight: 650;
}
@media (max-width: 640px) {
  dl {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .directory {
    margin: 0;
  }
  form {
    gap: 6px;
  }
  input {
    padding-inline: 8px;
  }
}
</style>
