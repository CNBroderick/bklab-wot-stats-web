<script setup lang="ts">
import {
  ChevronDown,
  Download,
  ExternalLink,
  FolderOpen,
  History,
  Package,
  ShieldCheck,
} from 'lucide-vue-next'
import type assistant from '../../data/plugin-release.json'

const props = defineProps<{
  title: string
  description: string
  release: typeof assistant
  history_path: string
  remove_note: string
}>()
const { version, wotVersion: client, repoUrl: repository, wbp } = props.release
const packages = [props.release, wbp].map(({ fileName, downloadUrl, sha256, size }, index) => ({
  file_name: fileName,
  url: downloadUrl,
  sha256,
  size: (size / 1024).toFixed(1) + ' KiB',
  format: index ? 'WBP 增强包' : 'WOTMOD',
  method: index ? '偶游盒子安装' : '手动安装',
  icon: index ? Package : FolderOpen,
}))
</script>

<template>
  <article class="plugin-page">
    <div class="eyebrow">履迹 · 插件下载</div>
    <div class="title-line">
      <h1>{{ title }}</h1>
      <span class="version">v{{ version }}</span>
    </div>
    <p class="description">{{ description }}</p>
    <div class="metadata">
      <span>360 国服 {{ client }} · Windows · 免费</span>
      <div class="resources">
        <router-link :to="history_path" :aria-label="title + '更新日志'"><history />更新日志</router-link>
        <a :href="repository" target="_blank" rel="noopener noreferrer"><external-link />GitHub 源码</a>
      </div>
    </div>
    <section class="installer" aria-label="下载与安装">
      <h2>下载与安装</h2>
      <p>退出游戏，{{ remove_note }}。两种方式任选其一。</p>
      <div class="methods">
        <section v-for="(pkg, i) in packages" :key="pkg.file_name" class="method">
          <h3><component :is="pkg.icon" />{{ pkg.method }}</h3>
          <p v-if="i === 0">
            放入游戏目录的 <code>mods\{{ client }}\</code>，无需解压。
          </p>
          <p v-else>双击 WBP 文件，按提示安装。打开盒子的「工具 → 增强包管理」确认已启用。</p>
          <a class="download" :href="pkg.url" :download="pkg.file_name">
            <download />下载 {{ pkg.format }}<small>{{ pkg.size }}</small>
          </a>
          <slot v-if="i === 0" name="directory" />
          <a
            v-else
            class="box-link"
            href="https://wot.ouj.com/hezi/index.html"
            target="_blank"
            rel="noopener noreferrer"
          >
            下载盒子 <external-link />
          </a>
        </section>
      </div>
      <details class="checksums">
        <summary><shield-check />校验安装包 SHA-256 <chevron-down /></summary>
        <div v-for="pkg in packages" :key="pkg.file_name">
          <b>{{ pkg.file_name }}</b>
          <code>{{ pkg.sha256 }}</code>
        </div>
      </details>
    </section>
    <div class="usage"><slot /></div>
  </article>
</template>

<style scoped>
@reference "@/app/styles/main.css";
.plugin-page {
  max-width: 980px;
  margin: 10px auto;
  line-height: 1.75;
  overflow-wrap: anywhere;
}
.title-line,
.metadata,
.resources {
  @apply flex flex-wrap items-center;
  gap: 8px 16px;
}
.title-line {
  margin: 10px 0;
}
h1 {
  font-size: clamp(25px, 3vw, 38px);
  margin: 0;
  font-weight: 750;
}
.version {
  color: var(--gold);
  background: color-mix(in srgb, var(--gold) 10%, transparent);
  border-radius: 5px;
  padding: 2px 9px;
  font: 600 14px/1.6 monospace;
}
p,
.metadata,
.checksums {
  color: var(--mute);
}
.metadata {
  justify-content: space-between;
  margin-top: 14px;
  font-size: 14px;
}
a,
summary {
  @apply inline-flex items-center gap-2;
  color: var(--gold);
  font-weight: 600;
}
a:hover,
summary:hover {
  text-decoration: underline;
}
a svg,
summary svg {
  width: 16px;
  height: 16px;
}
.installer {
  border-block: 1px solid var(--line);
  padding: 22px 0 16px;
  margin: 22px 0 28px;
}
h2,
.usage :deep(h2) {
  font-size: 21px;
  font-weight: 650;
  margin-bottom: 6px;
}
.methods {
  @apply grid gap-4;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 16px 0;
}
.method {
  display: grid;
  grid-template-rows: subgrid;
  grid-row: span 4;
  align-items: start;
  background: var(--panel);
  border: 1px solid var(--line);
  padding: 20px 22px 16px;
  border-radius: 12px;
  row-gap: 12px;
}
.method h3 {
  font-size: 17px;
}
.method h3 svg {
  color: var(--gold);
}
.method p {
  font-size: 14px;
}
.method code {
  white-space: nowrap;
  font-weight: 600;
}
.download {
  border: 1px solid var(--gold);
  border-radius: 7px;
  padding: 10px 14px;
  line-height: 1.5;
}
.method:first-child .download {
  background: var(--gold);
  color: var(--bg);
}
.download small {
  margin-left: auto;
  font-size: 13px;
  font-weight: 500;
}
.download:hover {
  text-decoration: none;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--gold) 25%, transparent);
}
.box-link {
  justify-self: start;
  font-size: 14px;
}
.checksums {
  font-size: 14px;
}
summary {
  cursor: pointer;
  color: inherit;
  list-style: none;
}
summary::-webkit-details-marker {
  display: none;
}
details[open] summary svg:last-child {
  transform: rotate(180deg);
}
.checksums div {
  margin-top: 10px;
}
.checksums code {
  display: block;
  font-size: 13px;
  user-select: all;
}
.usage :deep(h2:not(:first-child)) {
  margin-top: 30px;
}
.usage :deep(h3) {
  font-size: 17px;
  margin-top: 16px;
}
.usage :deep(p),
.usage :deep(figcaption),
.usage :deep(li) {
  color: var(--mute);
  margin: 9px 0;
}
.usage :deep(a) {
  color: var(--gold);
}
.usage :deep(a:hover) {
  text-decoration: underline;
}
.usage :deep(ol) {
  list-style: decimal;
  padding-left: 1.5em;
}
.usage :deep(li::marker) {
  font-weight: 650;
  color: var(--gold);
}
.usage :deep(img) {
  border-radius: 10px;
  border: 1px solid var(--line);
  height: auto;
}
.usage :deep(figcaption) {
  text-align: center;
  font-size: 13px;
}
@media (max-width: 740px) {
  .plugin-page {
    margin-top: 0;
  }
  .eyebrow {
    display: none;
  }
  .title-line {
    margin: 0 0 8px;
    column-gap: 8px;
  }
  .metadata {
    margin-top: 8px;
    row-gap: 4px;
  }
  .methods {
    margin-top: 12px;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  .method {
    grid-template-columns: 1fr auto;
    grid-template-rows: auto;
    grid-row: auto;
    padding: 12px 14px;
    gap: 8px;
    align-items: center;
  }
  .method > :last-child:not(.download) {
    grid-column: 2;
    grid-row: 1;
  }
  .method p,
  .download {
    grid-column: 1 / -1;
  }
  .method p {
    margin: 0;
  }
  .method h3 {
    font-size: 15px;
    gap: 6px;
  }
  .box-link {
    align-self: center;
  }
  .installer {
    margin: 12px 0 20px;
    padding-top: 10px;
  }
  .download {
    font-size: 14px;
    padding-inline: 10px;
  }
}
</style>
