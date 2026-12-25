<script setup lang="ts">
import { Download, FolderOpen, Package, ShieldCheck } from 'lucide-vue-next'
import release from '../data/plugin-release.json'
</script>
<template>
  <section class="guide">
    <div class="eyebrow">坦克世界 · 360 国服 PC 端</div>
    <h1>履迹 · 战绩助手</h1>
    <p>
      自动保存每场战斗的结算和生涯档案，回到车库后可查看同步结果。默认仅保存在本机，云端同步由你在游戏内开启。
    </p>
    <div class="facts">
      <b>v{{ release.version }}</b
      >国服 {{ release.wotVersion }} · Windows · 免费
      <router-link to="/changelog">历史版本与更新日志 →</router-link>
    </div>
    <h2>退出游戏后，任选一种方式安装</h2>
    <div class="methods">
      <section>
        <h3><folder-open />手动安装</h3>
        <p>
          将下载的文件放进游戏目录下的
          <code>mods\{{ release.wotVersion }}\</code>，无需解压。更新时移走旧版履迹文件，只保留一个版本。
        </p>
        <a :href="release.downloadUrl" download><download />下载 WOTMOD</a>
      </section>
      <section>
        <h3><package />偶游坦克世界盒子</h3>
        <p>双击下载的 WBP，按盒子提示安装。在「工具 → 增强包管理」确认履迹已启用。无需再安装 WOTMOD。</p>
        <a :href="release.wbp.downloadUrl" download><download />下载 WBP 增强包</a>
      </section>
    </div>
    <h2>如何查看第一场战绩？</h2>
    <p>
      进入车库，找到履迹通知并打开数据目录。完成一场战斗并收到结算后，把账号文件夹拖到<router-link to="/"
        >履迹首页</router-link
      >，即可对比车辆均伤、地图胜率和银币净收益。
    </p>
    <p>
      默认目录为
      <code>%USERPROFILE%\Documents\坦克世界战绩</code>。如果已迁移文档目录，请以游戏内显示的路径为准。
    </p>
    <details>
      <summary><shield-check />校验安装包 SHA-256</summary>
      <p>
        WOTMOD <code>{{ release.sha256 }}</code>
      </p>
      <p>
        WBP <code>{{ release.wbp.sha256 }}</code>
      </p>
    </details>
  </section>
</template>
<style scoped>
@reference "@/app/styles/main.css";
.guide {
  max-width: 960px;
  margin: auto;
  line-height: 1.8;
}
h1 {
  font-size: clamp(26px, 3vw, 38px);
  font-weight: 750;
}
h2 {
  margin: 28px 0 12px;
  font-size: 19px;
  font-weight: 650;
}
h3 {
  font-size: 17px;
  font-weight: 600;
}
p {
  color: var(--mute);
  margin: 10px 0;
  overflow-wrap: anywhere;
}
a,
b {
  color: var(--gold);
}
a:hover {
  text-decoration: underline;
}
.facts,
summary,
.methods a {
  @apply flex items-center gap-2 flex-wrap;
}
.facts {
  font-size: 14px;
  margin-top: 18px;
  gap: 14px;
}
.methods {
  @apply grid gap-4;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 310px), 1fr));
}
.methods section {
  @apply flex flex-col;
  background: var(--panel);
  border: 1px solid var(--line);
  padding: 22px;
  border-radius: 14px;
}
.methods p {
  margin: 14px 0 22px;
}
.methods a {
  margin-top: auto;
  border: 1px solid var(--gold);
  width: fit-content;
  border-radius: 8px;
  padding: 7px 14px;
  font-weight: 650;
}
.methods section:first-child a {
  color: var(--bg);
  background: var(--gold);
}
details {
  border-top: 1px solid var(--line);
  padding: 16px 0;
  margin-top: 24px;
  font-size: 14px;
}
</style>
