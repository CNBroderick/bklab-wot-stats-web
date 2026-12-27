<script setup lang="ts">
import { ref } from 'vue'
import { Download, Package, ExternalLink } from 'lucide-vue-next'
import release from '../data/consumables-release.json'
import rules from '../assets/guide/guide-consumables-panel.png'
import ammo from '../assets/guide/guide-consumables-ammo.png'

const screenshots = [
  { name: '给养规则', src: rules, detail: '4、5、6 号键分别指定给养。少于三栏的车辆可单独设置。' },
  { name: '炮弹设置', src: ammo, detail: '设定补充阈值和弹种比例，也可以只固定 1、2、3 号弹序。' },
]
const selected = ref(0)
</script>

<template>
  <article class="consumables">
    <div class="eyebrow">履迹 · 车库插件　/　v{{ release.version }}</div>
    <h1>履迹给养管理器</h1>
    <p>切换车辆时，按你的规则检查两套给养和炮弹。配置保存在本机，按游戏账号分开，无需安装战绩助手。</p>
    <div class="layout">
      <section>
        <h2>下载与安装</h2>
        <p>360 国服 PC 端 {{ release.wotVersion }} · 免费</p>
        <div class="packages">
          <a :href="release.downloadUrl" :download="release.fileName"><download />下载 WOTMOD<small>手动安装</small></a>
          <a :href="release.wbp.downloadUrl" :download="release.wbp.fileName"><package />下载 WBP 增强包<small>偶游盒子</small></a>
        </div>
        <p>退出游戏，移走旧版和测试包。两种格式只安装一种。</p>
        <p><b>手动安装</b>　将 WOTMOD 放入游戏目录的 <code>mods\{{ release.wotVersion }}\</code>，无需解压。</p>
        <p><b>偶游盒子</b>　双击 WBP，按提示安装。在「工具 → 增强包管理」确认启用。</p>
        <div class="links">
          <router-link to="/consumables-changelog">更新日志 →</router-link>
          <a :href="release.repoUrl" target="_blank" rel="noopener noreferrer">GitHub 源码 <external-link /></a>
        </div>
      </section>
      <figure>
        <div class="switch">
          <button v-for="(shot, i) in screenshots" :key="shot.name" type="button" :aria-pressed="selected === i" @click="selected = i">{{ shot.name }}</button>
        </div>
        <img :src="screenshots[selected].src" :alt="'履迹给养管理器 · ' + screenshots[selected].name" width="1000" height="616" />
        <figcaption>界面示例　{{ screenshots[selected].detail }}</figcaption>
      </figure>
    </div>
    <section class="guide">
      <h2>第一次使用</h2>
      <ol>
        <li><b>打开配置</b>　进入车库给养页，点击「自动补给」右侧的「履迹给养管理器」，也可在系统通知中点「本地给养配置」。</li>
        <li><b>预览规则</b>　按车辆、角色、类型、属性和等级设置条件。每个栏位从上向下取首条不继承的设置。先用「规则预览」检查，再保存。</li>
        <li><b>选择检查方式</b>　在「自动调整与排除」开启自动调整。双方案检查可能临时切换给养与炮弹，完成后恢复原方案，或按设置回到第一套。</li>
        <li><b>分享配置</b>　复制完整的 LJ0- 离线分享码。导入后先核对草稿，保存会关闭自动调整及购买授权。请留意规则名和车辆名单也会随码分享。</li>
      </ol>
      <p class="warning"><b>银币消费提醒</b>　全新安装默认关闭自动调整和自动购买。升级会沿用原设置。开启后，进车库、切车或主动关闭配置窗口都可能触发装配和银币消费。给养和炮弹分别授权，游戏原有自动补给仍独立生效。</p>
      <p>弹量严格低于阈值才按比例补满，满载时只检查固定弹序。无法唯一识别三种弹药时会跳过配弹。版本检查只读取公开清单，不自动安装。</p>
    </section>
  </article>
</template>

<style scoped>
.consumables {max-width:1040px;margin:12px auto;line-height:1.7;overflow-wrap:anywhere}
h1 {font-size:clamp(28px,3vw,40px);font-weight:750;margin-top:6px}
h2 {font-size:21px;font-weight:650}
p, figcaption, li {color:var(--mute);margin:10px 0}
b {color:var(--text)}
.layout {display:grid;grid-template-columns:minmax(0,4fr) minmax(0,5fr);gap:clamp(24px,4vw,64px);margin:30px 0}
.links,.packages,.switch,a {display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.links {gap:24px;margin-top:20px}
a {color:var(--gold)}
a:hover {text-decoration:underline}
svg {width:17px;height:17px}
.packages {margin:18px 0}
.packages a {width:100%;padding:10px 14px;border:1px solid var(--gold);border-radius:8px;font-weight:650}
.packages a:first-child {background:var(--gold);color:var(--bg)}
small {margin-left:auto;font-weight:500}
.switch {border-bottom:1px solid var(--line);margin-bottom:14px}
button {cursor:pointer;padding:6px 14px;color:var(--mute);border-bottom:2px solid transparent}
button[aria-pressed=true] {border-color:var(--gold);color:var(--gold);font-weight:650}
img {display:block;width:100%;height:auto;border-radius:8px}
figcaption {font-size:14px}
.guide {border-top:1px solid var(--line);padding-top:22px}
ol {list-style:decimal;padding-left:1.5em}
.warning {border-left:3px solid var(--gold);padding:12px 18px;background:var(--panel);margin:20px 0}
@media(max-width:950px){.layout{grid-template-columns:1fr}}
</style>
