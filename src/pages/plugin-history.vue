<script setup lang="ts">
import { computed } from 'vue'
import { Download, Package, CalendarDays, ExternalLink } from 'lucide-vue-next'
import plugin_entries from '../data/plugin-history.json'
import web_entries from '../data/web-history.json'

import consumables_entries from '../data/consumables-history.json'
import vehicle_entries from '../data/vehicle-filter-history.json'

const props = defineProps<{ web?: boolean; vehicle?: boolean; consumables?: boolean }>()
type HistoryEntry = (typeof web_entries)[number] & { client?: string; wbp?: boolean }
const entries = computed<HistoryEntry[]>(() => props.consumables ? consumables_entries : props.web ? web_entries : props.vehicle ? vehicle_entries : plugin_entries)
const releases = 'https://github.com/CNBroderick/bklab-wot-stats-web/releases/tag/v'

const cdn = computed(() => props.consumables
  ? 'https://wot-cdn.ly.run/plugin/consumables/bklab.wot.consumables_'
  : props.vehicle
  ? 'https://wot-cdn.ly.run/plugin/vehicle-filter/bklab.wot.vehicle.filter_'
  : 'https://wot-cdn.ly.run/plugin/releases/bklab.wot.stats_')
</script>
<template>
  <section class="history">
    <div class="eyebrow">履迹 · {{ web ? '战绩查询网站' : (vehicle || consumables) ? '车库插件' : '战绩助手' }}</div>
    <h1>{{ consumables ? '履迹给养管理器更新日志' : web ? 'Web 更新日志' : vehicle ? '坦克收益筛选更新日志' : '插件更新日志' }}</h1>
    <p v-if="web" class="intro">按发布时间倒序列出网站和离线版的更新。浏览器刷新即可使用已上线的版本。</p>
    <div v-else-if="consumables" class="intro">
      <p>退出游戏后移走旧版或测试包，WOTMOD 与 WBP 任选其一。升级保留本机规则与购买设置。</p>
      <div class="downloads"><router-link to="/consumables">返回给养管理器下载与安装说明</router-link></div>
    </div>
    <div v-else-if="vehicle" class="intro">
      <p>按游戏版本选择安装包。升级前请退出游戏，移走旧版和实验版，每次只安装一种格式。</p>
      <div class="downloads"><router-link to="/vehicle-filter">返回收益筛选与安装说明</router-link></div>
    </div>
    <div v-else class="intro">
      <p>请按游戏版本选择安装包。手动安装选 WOTMOD，使用偶游盒子选 WBP。同一版本只需安装一种。</p>
      <div class="downloads"><router-link to="/plugin">返回战绩助手下载与安装说明</router-link></div>
    </div>
    <article
      v-for="(entry, index) in entries"
      :key="entry.version"
      :class="{ latest: index === 0 }"
    >
      <div class="meta">
        <div class="version">v{{ entry.version }} <span v-if="index === 0">最新版</span></div>
        <time :datetime="entry.date"><calendar-days />{{ entry.date }}</time>
        <div v-if="!web" class="client"><package />国服 {{ entry.client }}</div>
      </div>
      <div class="notes">
        <h2>{{ entry.title }}</h2>
        <ul>
          <li v-for="change in entry.changes" :key="change">{{ change }}</li>
        </ul>
        <div v-if="web" class="downloads">
          <a :href="releases + entry.version" target="_blank" rel="noopener noreferrer">
            <external-link />GitHub 发布记录
          </a>
        </div>
        <div v-else class="downloads">
          <a :href="cdn + entry.version + '.wotmod'" download><download />WOTMOD</a>
          <a v-if="entry.wbp" :href="cdn + entry.version + '_' + entry.client + '.wbp'" download
            ><download />WBP</a
          >
          <span v-else>此版本未发布 WBP</span>
        </div>
      </div>
    </article>
  </section>
</template>
<style scoped>
@reference "@/app/styles/main.css";
.history {
  max-width: 1080px;
  margin: auto;
}
h1 {
  font-size: clamp(24px, 3vw, 32px);
  font-weight: 750;
  margin: 4px 0;
}
.intro,
li {
  color: var(--mute);
  font-size: 14px;
  line-height: 1.8;
  overflow-wrap: anywhere;
}
.intro {
  margin-bottom: 24px;
}
article {
  @apply grid items-start gap-6;
  grid-template-columns: 185px 1fr;
  border-bottom: 1px solid var(--line);
  padding: 26px;
}
.latest {
  background:
    linear-gradient(110deg, color-mix(in srgb, var(--gold) 7%, transparent), transparent 60%), var(--panel);
  border: 1px solid color-mix(in srgb, var(--gold) 38%, var(--line));
  border-radius: 14px;
}
.version,
time,
.client,
.downloads,
a {
  @apply flex items-center gap-2;
}
.version {
  font-size: 21px;
  font-weight: 700;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
}
.version span {
  color: var(--gold);
  font-size: 12px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--gold) 12%, transparent);
  padding: 2px 7px;
}
time,
.client,
.downloads {
  color: var(--mute);
  font-size: 13px;
  margin-top: 8px;
}
.history svg {
  width: 15px;
  height: 15px;
}
h2 {
  font-size: 18px;
  font-weight: 650;
  margin-bottom: 8px;
}
ul {
  list-style: disc;
  padding-left: 18px;
}
li::marker {
  color: var(--gold);
}
li + li {
  margin-top: 4px;
}
.downloads {
  flex-wrap: wrap;
  margin-top: 16px;
  gap: 10px;
}
a {
  font-weight: 600;
  color: var(--gold);
  padding: 6px 12px;
  border-radius: 7px;
  border: 1px solid var(--line);
  background: var(--panel);
}
a:hover {
  border-color: var(--gold);
}
.latest a:first-child {
  background: var(--gold);
  color: var(--bg);
  border-color: transparent;
}
@media (max-width: 760px) {
  article {
    grid-template-columns: 1fr;
    gap: 14px;
    padding: 20px 12px;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    column-gap: 14px;
  }
  .version {
    width: 100%;
  }
}
</style>
