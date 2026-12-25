<script setup lang="ts">
import { Download } from 'lucide-vue-next'
import release from '../../data/plugin-release.json'
const { fileName: file_name, downloadUrl: url, version, wbp } = release
</script>
<template>
  <div class="plugin-links">
    <router-link class="version-link" to="/changelog" title="查看插件更新日志"
      >插件 v{{ version }} · 更新日志</router-link
    >
    <a :href="url" :download="file_name"><download />下载插件</a>
    <a :href="wbp.downloadUrl" :download="wbp.fileName" title="偶游坦克世界盒子增强包">下载 WBP</a>
    <router-link to="/plugin">安装插件</router-link>
  </div>
</template>
<style scoped>
.plugin-links,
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
.plugin-links a {
  gap: 4px;
}
.plugin-links :is(a, button):hover {
  text-decoration: underline;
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
