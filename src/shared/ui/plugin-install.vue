<script setup lang="ts">
import { Boxes, ListFilter, Download, Package, BookOpen, History, MonitorDown } from 'lucide-vue-next'
import action_list from './action-list.vue'
import { software } from '../../data/software'
import release from '../../data/plugin-release.json'
const { fileName: file_name, downloadUrl: url, wbp } = release
</script>
<template>
  <component :is="action_list" class="plugin-links" label="下载与安装">
    <template #icon><download /></template>
    <div role="group" aria-label="战绩助手">
      <div class="group-title">战绩助手</div>
      <a :href="url" :download="file_name"><download />下载 WOTMOD<small>手动安装</small></a>
      <a :href="wbp.downloadUrl" :download="wbp.fileName"><package />下载 WBP<small>偶游盒子</small></a>
      <router-link to="/plugin"><book-open />安装插件</router-link>
    </div>
    <hr />
    <router-link to="/vehicle-filter"><list-filter />坦克收益筛选</router-link>
    <router-link to="/consumables"><boxes />履迹给养管理器</router-link>
    <a href="/offline.html" download="wot-stats.html"><monitor-down />下载离线版</a>
    <hr />
    <div role="group" aria-label="更新日志">
      <div class="group-title">更新日志</div>
      <router-link v-for="item in software" :key="item.path" :to="item.path"
        :aria-label="item.name + '更新日志 v' + item.release.version">
        <history />{{ item.name }}<small>v{{ item.release.version }}</small>
      </router-link>
    </div>
  </component>
</template>
<style scoped>
@reference "@/app/styles/main.css";
.group-title {
  @apply px-2.5 py-1 text-xs font-semibold;
  color: var(--gold);
}
.plugin-links :deep(.choices a) {
  padding-block: 8px;
}
.plugin-links :deep(.choices a:is(:hover, :focus-visible, .router-link-active)) {
  background: var(--bg);
  color: var(--gold);
}
small {
  @apply ml-auto text-xs tabular-nums;
  color: var(--mute);
}
.plugin-links {
  color: var(--gold);
}
@media (max-width: 640px) {
  .plugin-links {
    margin: 0 auto 0 0;
  }
}
</style>
