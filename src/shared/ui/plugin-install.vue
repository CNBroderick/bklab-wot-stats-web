<script setup lang="ts">
import { ListFilter, Download, Package, BookOpen, History, MonitorDown } from 'lucide-vue-next'
import action_list from './action-list.vue'
import web_history from '../../data/web-history.json'
import release from '../../data/plugin-release.json'
const { fileName: file_name, downloadUrl: url, version, wbp } = release
</script>
<template>
  <component :is="action_list" class="plugin-links" label="下载与安装">
    <template #icon><download /></template>
    <a :href="url" :download="file_name"><download />下载插件 · WOTMOD</a>
    <a :href="wbp.downloadUrl" :download="wbp.fileName"><package />下载 WBP · 偶游盒子</a>
    <router-link to="/plugin"><book-open />安装插件</router-link>
    <router-link class="version-link" to="/changelog"><history />插件 v{{ version }} · 更新日志</router-link>
    <hr />
    <router-link to="/vehicle-filter"><list-filter />坦克收益筛选</router-link>
    <router-link to="/web-changelog"><history />Web v{{ web_history[0].version }} · 更新日志</router-link>
    <a href="/offline.html" download="wot-stats.html"><monitor-down />下载离线版</a>
  </component>
</template>
<style scoped>
.plugin-links {
  color: var(--gold);
}
@media (max-width: 640px) {
  .plugin-links {
    margin: 0 auto 0 0;
  }
}
</style>
