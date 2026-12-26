<script setup lang="ts">
import { Download, Package } from 'lucide-vue-next'
import analysis from '../data/vehicle-filter-analysis.json'
import pages from '../data/public-pages.json'
import release from '../data/vehicle-filter-release.json'
import screenshot from '../assets/guide/guide-vehicle-filter.png'
const filters = [
  ['银+', '银币加成', '只看自带银币加成的坦克，排除仅有经验加成的奖励车。'],
  ['经+', '经验加成', '按坦克自带的经验加成筛选，和每日首胜倍率分开。'],
  ['债+', '战争债券', '只看可赚取战争债券的坦克，沿用原生筛选条件，不检查本周剩余额度。'],
]
</script>
<template>
  <article class="vehicle-filter">
    <div>
      <div class="eyebrow">履迹 · 车库插件　/　v{{ release.version }}</div>
      <h1>坦克收益筛选</h1>
      <p>打开车库的「坦克筛选」，在「特殊分类」末尾选择收益类型。多选时，坦克要同时满足所有条件。再次点击即可取消。</p>
      <dl>
        <div v-for="[label, title, detail] in filters" :key="label">
          <dt><span>{{ label }}</span>{{ title }}</dt>
          <dd>{{ detail }}</dd>
        </div>
      </dl>
      <h2>下载与安装</h2>
      <p>v{{ release.version }} 按游戏账号记住三项选择，回库和重启后自动恢复。点击重置可清除记录。</p>
      <p>每天进入普通车库后最多检查一次新版。收到通知时，「立即下载」打开本页，「忽略此版本」只对当前账号和该版本生效。</p>
      <router-link to="/vehicle-filter-changelog">坦克收益筛选更新日志 →</router-link>
      <p>360 国服 PC 端 {{ release.wotVersion }} · 免费 · 无需战绩助手</p>
      <div class="downloads">
        <a :href="release.downloadUrl" download><download />下载 WOTMOD</a>
        <a :href="release.wbp.downloadUrl" download><package />下载 WBP 增强包</a>
      </div>
      <p>退出游戏，移走旧版、实验版收益筛选或银币筛选插件。以下方式任选一种。</p>
      <p><b>直接安装</b>　把 WOTMOD 放入游戏目录的 <code>mods\{{ release.wotVersion }}\</code>，无需解压。</p>
      <p><b>偶游盒子</b>　双击 WBP，按提示安装，在「工具 → 增强包管理」确认启用。</p>
      <a :href="release.repoUrl" target="_blank" rel="noopener noreferrer">在 GitHub 查看源码 ↗</a>
      <h2>和《坦克筛选管理器》怎么选？</h2>
      <p>{{ pages['/vehicle-filter'].comparison }}</p>
      <table aria-label="两款车库筛选插件对比">
        <thead><tr><th scope="col">对比项</th><th scope="col">履迹收益筛选<br />v{{ release.version }}</th><th scope="col">坦克筛选管理器<br />v2.0.5</th></tr></thead>
        <tbody>
          <tr v-for="[label, ours, theirs] in analysis.rows" :key="label">
            <th scope="row">{{ label }}</th><td>{{ ours }}</td><td>{{ theirs }}</td>
          </tr>
        </tbody>
      </table>
      <p>仅比较上述版本。两款插件同装时的组合筛选与重置尚未验证。</p>
      <details class="technical">
        <summary>{{ analysis.title }}</summary>
        <p>{{ analysis.scope }}</p>
        <section v-for="section in analysis.sections" :key="section.title">
          <h3>{{ section.title }}</h3>
          <p v-for="paragraph in section.paragraphs" :key="paragraph">{{ paragraph }}</p>
        </section>
      </details>
    </div>
    <figure>
      <img :src="screenshot" alt="游戏实测，选中 IX 级和银币加成后，509 辆坦克中显示 46 辆" width="288" height="670" />
      <figcaption>v0.0.1 实测 · IX 级 + 银币加成，筛出 46 辆</figcaption>
    </figure>
  </article>
</template>
<style scoped>
.vehicle-filter { display:grid; grid-template-columns:minmax(0,1fr) 266px; gap:clamp(26px,5vw,76px); align-items:start; max-width:990px; margin:12px auto; line-height:1.7; }
h1 { font-size:clamp(28px,3vw,40px); font-weight:750; margin-top:6px; }
h2 { font-size:21px; font-weight:650; margin-top:28px; }
p, dd, figcaption { color:var(--mute); overflow-wrap:anywhere; }
p { margin:10px 0; }
dl { margin:24px 0; border-block:1px solid var(--line); padding:10px 0; }
dl div { display:grid; grid-template-columns:145px 1fr; padding:10px 0; }
dt, b { font-weight:650; color:var(--text); }
dt span { display:inline-block; text-align:center; width:42px; margin-right:12px; border:1px solid var(--line); background:var(--panel); border-radius:5px; color:var(--gold); }
a { color:var(--gold); }
a:hover { text-decoration:underline; }
.downloads { display:flex; gap:12px; flex-wrap:wrap; margin:18px 0; }
.downloads a { display:flex; align-items:center; gap:8px; padding:10px 16px; border:1px solid var(--gold); border-radius:8px; font-weight:650; }
.downloads a:first-child { background:var(--gold); color:var(--bg); }
.downloads svg { width:18px; }
table { width:100%; min-width:0; table-layout:fixed; font-size:14px; text-align:left; overflow-wrap:anywhere; }
th, td { text-align:left; vertical-align:top; padding:10px 6px; border-bottom:1px solid var(--line); }
th { font-weight:650; }
th:first-child { width:20%; }
thead { background:var(--panel); }
td { color:var(--mute); }
.technical { border-block:1px solid var(--line); margin-top:18px; }
.technical summary { cursor:pointer; color:var(--gold); font-weight:650; padding:14px 0; }
.technical h3 { font-weight:650; font-size:17px; margin-top:22px; }
.technical section { margin-bottom:20px; }
figure { margin:0 auto; text-align:center; }
img { width:100%; max-width:266px; height:auto; border-radius:10px; border:1px solid var(--line); }
figcaption { font-size:13px; margin-top:10px; }
@media(max-width:960px){.vehicle-filter { grid-template-columns:1fr; } dl div{grid-template-columns:1fr;gap:6px;}}
</style>
