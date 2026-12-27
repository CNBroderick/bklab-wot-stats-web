<script setup lang="ts">
import { Download, FolderOpen, Package, ShieldCheck } from 'lucide-vue-next'
import directory_install from '../shared/ui/directory-install.vue'
import overview from '../assets/guide/guide-overview.png'
import credits from '../assets/guide/guide-credits.png'
import detail from '../assets/guide/guide-detail.png'
import ai_review from '../assets/guide/guide-ai-review.png'
import release from '../data/plugin-release.json'
const shots = [
  {
    src: overview,
    title: '最近换了辆车，均伤提高了吗？',
    text: '按战车、日期或地图筛选，比较近期表现与生涯数据。点击趋势图上的日期，可以查看当天的战斗。',
    caption: '战绩总览 · 离线版示例数据',
    width: 1046,
    height: 1003,
  },
  {
    src: credits,
    title: '哪辆车最赚银币？',
    text: '按场均净收益排列战车，设置最低场次，减少偶然一场高收益对排名的影响。',
    caption: '每日收支与车辆排行 · 离线版示例数据',
    width: 1046,
    height: 1275,
  },
  {
    src: detail,
    title: '输了这场，银币也亏了吗？',
    text: '这场虽然战败，收入 57,256，扣掉 43,200 的支出，仍赚了 14,056 银币。打开结算还能查看双方的伤害、协助和击毁数。',
    caption: '单场结算 · 离线版示例数据',
    width: 1200,
    height: 820,
  },
  {
    src: ai_review,
    title: '让 AI 找出你的高光战斗',
    text: '用能读取本地文件的 AI 助手打开账号文件夹，试着这样问它。',
    caption: 'AI 读取 2,293 场本地战绩后的脱敏结果。最高伤害来自限时活动，另列标准模式纪录。',
    width: 1500,
    height: 939,
  },
]
</script>
<template>
  <section class="guide">
    <div class="eyebrow">坦克世界 · 360 国服 PC 端</div>
    <h1>履迹 · 战绩助手插件</h1>
    <p>
      战斗结算后自动保存战绩，可在履迹查看车辆表现、地图胜率和银币收支。默认保存在本机，无需登录。
    </p>
    <div class="facts">
      <b>v{{ release.version }}</b
      >国服 {{ release.wotVersion }} · Windows · 免费
      <router-link to="/changelog">历史版本与更新日志 →</router-link>
    </div>
    <h2>下载安装 · 退出游戏后任选一种方式</h2>
    <div class="methods">
      <section>
        <h3><folder-open />手动安装 WOTMOD</h3>
        <p>
          将下载的文件放进游戏目录下的
          <code>mods\{{ release.wotVersion }}\</code>，无需解压。更新时移走旧版履迹文件，只保留一个版本。
        </p>
        <a :href="release.downloadUrl" download><download />下载 WOTMOD</a>
        <component :is="directory_install" />
      </section>
      <section>
        <h3><package />偶游盒子安装 WBP</h3>
        <p>双击下载的 WBP，按盒子提示安装。在「工具 → 增强包管理」确认履迹已启用。无需再安装 WOTMOD。</p>
        <div class="box-actions">
          <a href="https://wot.ouj.com/hezi/index.html" target="_blank" rel="noopener noreferrer"><download />下载盒子</a>
          <a :href="release.wbp.downloadUrl" download><download />下载 WBP 增强包</a>
        </div>
      </section>
    </div>
    <details>
      <summary><shield-check />校验安装包 SHA-256</summary>
      <p>
        WOTMOD <code>{{ release.sha256 }}</code>
      </p>
      <p>
        WBP <code>{{ release.wbp.sha256 }}</code>
      </p>
    </details>
    <h2>查看第一场战绩</h2>
    <ol class="steps">
      <li>进入车库，完成一场战斗并等待结算。</li>
      <li>在游戏通知中心找到履迹，点击「打开目录」。</li>
      <li>把账号文件夹拖入<router-link to="/import">本地导入页</router-link>，即可查看战绩。</li>
    </ol>
    <p>默认目录为 <code>%USERPROFILE%\Documents\坦克世界战绩</code>。如果已迁移文档目录，请以游戏内显示的路径为准。</p>
    <router-link to="/local-files">查看本地战绩目录与文件说明 →</router-link>
    <p>需要跨设备查看时，可在游戏内开启云端上报，再从通知中心一键登录。</p>
    <h2>战绩分析示例</h2>
    <section v-for="shot in shots" :key="shot.src">
      <h3>{{ shot.title }}</h3>
      <p>{{ shot.text }}</p>
      <template v-if="shot.src === ai_review">
        <blockquote>
          请先读 AGENTS.md，再扫描 battles
          文件夹里所有月份的战绩。哪一场我打出的伤害最高？哪一场我净赚的银币最多？请分别列出战斗时间、坦克、胜负、伤害和净银币。并列第一的都列出来。
        </blockquote>
        <p>
          还可以追问：“最近 30 天，我开哪辆坦克打钱最稳？只看至少打了 10
          场的车，比较场均净收益和盈利场次占比。”
        </p>
        <p>使用第三方 AI 前请检查文件内容与读取权限。战绩可能包含昵称和账号信息。</p>
      </template>
      <figure>
        <a :href="shot.src" target="_blank" rel="noopener noreferrer"
          ><img :src="shot.src" :alt="shot.caption" :width="shot.width" :height="shot.height" loading="lazy"
        /></a>
        <figcaption>{{ shot.caption }} · 点击查看原图</figcaption>
      </figure>
    </section>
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
.box-actions {
  @apply flex flex-wrap gap-2 mt-auto;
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
.steps {
  @apply list-decimal pl-6 space-y-1;
}
.steps li::marker {
  color: var(--gold);
  font-weight: 650;
}
blockquote {
  background: var(--panel);
  padding: 16px 20px;
  border-left: 4px solid var(--gold);
  border-radius: 6px;
}
figure img {
  display: block;
  width: 100%;
  height: auto;
  border: 1px solid var(--line);
  border-radius: 12px;
  cursor: zoom-in;
}
figcaption {
  color: var(--mute);
  font-size: 14px;
  text-align: center;
  margin: 8px 0 30px;
}
</style>
