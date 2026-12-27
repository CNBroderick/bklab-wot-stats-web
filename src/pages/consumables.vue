<script setup lang="ts">
import { ref } from 'vue'
import plugin_download from '../shared/ui/plugin-download.vue'
import release from '../data/consumables-release.json'
import rules from '../assets/guide/guide-consumables-panel.png'
import ammo from '../assets/guide/guide-consumables-ammo.png'

const screenshots = [
  {
    name: '给养规则',
    src: rules,
    detail: '4、5、6 号键分别指定给养。少于三栏的车辆可单独设置。',
  },
  {
    name: '炮弹设置',
    src: ammo,
    detail: '设定补充阈值和弹种比例，也可以只固定 1、2、3 号弹序。',
  },
]
const selected = ref(0)
</script>

<template>
  <component
    :is="plugin_download"
    class="consumables"
    title="履迹给养管理器"
    description="切换车辆时，按你的规则检查两套给养和炮弹。配置保存在本机，按游戏账号分开，无需安装战绩助手。"
    :release="release"
    history_path="/consumables-changelog"
    remove_note="移走旧版给养管理器和测试包"
  >
    <h2>设置给养和炮弹</h2>
    <div class="setup">
      <ol>
        <li>
          <b>打开配置</b
          >　进入车库给养页，点击「自动补给」右侧的「履迹给养管理器」，也可在系统通知中点「本地给养配置」。
        </li>
        <li>
          <b>预览规则</b
          >　按车辆、角色、类型、属性和等级设置条件。每个栏位从上向下取首条不继承的设置。先用「规则预览」检查，再保存。
        </li>
        <li>
          <b>选择检查方式</b
          >　在「自动调整与排除」开启自动调整。双方案检查可能临时切换给养与炮弹，完成后恢复原方案，或按设置回到第一套。
        </li>
        <li>
          <b>分享配置</b>　复制完整的 LJ0-
          离线分享码。导入后先核对草稿，保存会关闭自动调整及购买授权。请留意规则名和车辆名单也会随码分享。
        </li>
      </ol>
      <figure>
        <div class="switch">
          <button
            v-for="(shot, i) in screenshots"
            :key="shot.name"
            type="button"
            :aria-pressed="selected === i"
            @click="selected = i"
          >
            {{ shot.name }}
          </button>
        </div>
        <img
          :src="screenshots[selected].src"
          :alt="'履迹给养管理器 · ' + screenshots[selected].name"
          width="1000"
          height="616"
        />
        <figcaption>界面示例　{{ screenshots[selected].detail }}</figcaption>
      </figure>
    </div>
    <p class="warning">
      <b>银币消费提醒</b
      >　全新安装默认关闭自动调整和自动购买。升级会沿用原设置。开启后，进车库、切车或主动关闭配置窗口都可能触发装配和银币消费。给养和炮弹分别授权，游戏原有自动补给仍独立生效。
    </p>
    <p>
      弹量低于阈值时按比例补满，满载时只检查固定弹序。开启游戏自动补给后，如果空弹架仍保留同弹序的配弹计划，替换前会显示原计划、新计划和预计花费，确认后才装填。无法唯一识别三种弹药时会跳过配弹。版本检查只读取公开清单，不自动安装。
    </p>
  </component>
</template>

<style scoped>
.setup {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 5fr);
  gap: 32px;
  align-items: start;
}
.switch {
  display: flex;
  gap: 10px;
  border-bottom: 1px solid var(--line);
  margin-bottom: 14px;
}
button {
  padding: 6px 14px;
  color: var(--mute);
  border-bottom: 2px solid transparent;
}
button[aria-pressed='true'] {
  border-color: var(--gold);
  color: var(--gold);
  font-weight: 650;
}
img {
  display: block;
  width: 100%;
}
.warning {
  border-left: 3px solid var(--gold);
  padding: 12px 18px;
  background: var(--panel);
}
@media (max-width: 850px) {
  .setup {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
}
</style>
