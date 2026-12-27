<script setup lang="ts">
import plugin_download from '../shared/ui/plugin-download.vue'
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
  <component
    :is="plugin_download"
    class="guide"
    title="履迹 · 战绩助手插件"
    description="每场战斗结算后自动保存战绩，方便查看车辆表现、地图胜率和银币收支。默认保存在本机，无需登录。"
    :release="release"
    history_path="/changelog"
    remove_note="移走旧版战绩助手"
  >
    <template #directory><component :is="directory_install" /></template>
    <h2>查看第一场战绩</h2>
    <ol>
      <li>进入车库，完成一场战斗并等待结算。</li>
      <li>在游戏通知中心找到履迹，点击「打开目录」。</li>
      <li>把账号文件夹拖入<router-link to="/import">本地导入页</router-link>，即可查看战绩。</li>
    </ol>
    <p>
      默认目录为
      <code>%USERPROFILE%\Documents\坦克世界战绩</code>。如果已迁移文档目录，请以游戏内显示的路径为准。
    </p>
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
  </component>
</template>

<style scoped>
blockquote {
  background: var(--panel);
  padding: 16px 20px;
  border-left: 4px solid var(--gold);
  border-radius: 6px;
}
figure img {
  display: block;
  width: 100%;
  cursor: zoom-in;
}
figure {
  margin-bottom: 28px;
}
</style>
