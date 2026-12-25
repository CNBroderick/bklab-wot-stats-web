<script setup lang="ts">
import guide from '../data/local-files.json'
</script>
<template>
  <article class="files">
    <router-link to="/plugin">← 履迹战绩助手</router-link>
    <h1>本地战绩目录说明</h1>
    <p>{{ guide.intro }}</p>
    <div class="tree">
      <b>{{ guide.root }}</b>
      <div v-for="([path], i) in guide.groups[0].items" :key="path">
        <code>{{ i === guide.groups[0].items.length - 1 ? '└─' : '├─' }} {{ path }}</code>
      </div>
    </div>
    <p>
      上图为常用文件。默认使用系统「文档」目录，迁移文档或自定义导出位置后，以游戏内打开的位置为准。首次登录和结算后文件会逐步生成。
    </p>
    <router-link to="/import">选择账号文件夹，开始本地分析 →</router-link>
    <section v-for="group in guide.groups" :key="group.title">
      <h2>{{ group.title }}</h2>
      <dl>
        <div v-for="[path, desc] in group.items" :key="path">
          <dt>
            <code>{{ path }}</code>
          </dt>
          <dd>{{ desc }}</dd>
        </div>
      </dl>
    </section>
    <h2>如何读懂单场流水？</h2>
    <p>{{ guide.fields }}</p>
    <h2>四种战绩文件的数据结构</h2>
    <p>{{ guide.reading }}</p>
    <details v-for="format in guide.formats" :key="format.file">
      <summary>{{ format.title }} · <code>{{ format.file }}</code></summary>
      <p>{{ format.intro }}</p>
      <dl>
        <div v-for="[field, meaning] in format.fields" :key="field">
          <dt><code>{{ field }}</code></dt>
          <dd>{{ meaning }}</dd>
        </div>
      </dl>
      <h3>结构示例</h3>
      <pre><code>{{ JSON.stringify(format.example, null, format.file.endsWith('.jsonl') ? 0 : 2) }}</code></pre>
    </details>
    <h2>哪些文件不宜分享？</h2>
    <p>{{ guide.privacy }}</p>
  </article>
</template>
<style scoped>
.files {
  max-width: 930px;
  margin: auto;
  line-height: 1.8;
  overflow-wrap: anywhere;
}
a,
b,
dt {
  color: var(--gold);
}
a:hover {
  text-decoration: underline;
}
h1 {
  font-size: clamp(25px, 3vw, 36px);
  font-weight: 750;
  margin-top: 10px;
}
h2 {
  font-size: 20px;
  font-weight: 650;
  margin: 28px 0 10px;
}
p,
dd {
  color: var(--mute);
}
p {
  margin: 12px 0;
}
details {
  border-top: 1px solid var(--line);
  padding: 14px 0;
}
summary {
  color: var(--gold);
  cursor: pointer;
  font-weight: 600;
}
h3 { margin: 14px 0 6px }
pre {
  background: var(--panel);
  padding: 16px;
  white-space: pre-wrap;
  border-radius: 10px;
}
dl div > * { min-width: 0 }
.tree,
dl {
  border: 1px solid var(--line);
  background: var(--panel);
  border-radius: 14px;
}
.tree {
  padding: 18px 22px;
}
code {
  font-size: 14px;
}
dl div {
  display: grid;
  grid-template-columns: minmax(230px, 30%) 1fr;
  gap: 12px;
  padding: 16px 20px;
}
dl div + div {
  border-top: 1px solid var(--line);
}
@media (max-width: 720px) {
  dl div {
    grid-template-columns: 1fr;
    gap: 4px;
  }
}
</style>
