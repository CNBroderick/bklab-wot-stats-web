# 战绩查询网站开发规范

适用于 `bklab-wot-stats-web/`，含测试和脚本。平台架构、隐私及部署遵循上级项目约定。

## 命名

| 对象 | 规则 | 示例 |
|---|---|---|
| 文件名、Vue 模板标签 | kebab-case | `battle-result-card.vue`、`<battle-result-card />`、`use-battle-filters.ts` |
| JS/TS 变量、参数、函数、组合式函数、组件 props | snake_case | `battle_rows`、`load_month`、`use_battle_filters`、`account_id` |
| TypeScript interface 和 type | PascalCase（大驼峰） | `BattleSummary`、`BattleResult`、`VehicleFilter` |

组件声明和调用使用同一个 prop 名，如 `defineProps<{ account_id: string }>()` 对应 `<battle-result-card :account_id="account_id" />`。

外部契约保留原名，包括插件文件名、JSON 字段、FC 请求和响应、浏览器与第三方 API。读取时显式映射到内部命名，写出时恢复契约字段。禁止批量改写原始 JSON 的键。工具约定文件名如 `package.json`、`AGENTS.md` 保持原样。

```ts
const { accountId: account_id, arenaUniqueID: arena_unique_id } = summary
const request_body = { accountId: account_id, arenaUniqueID: arena_unique_id }
```

## 目录和样式

- `src/app/` 放路由、布局和全局样式，`src/pages/` 放页面入口，`src/features/<功能>/composables/` 放功能内共享逻辑。
- `src/domain/`、`src/data/`、`src/workers/` 分别放统计与归一化、文件与云端适配、后台计算。通用展示组件放 `src/shared/ui/`。
- Nuxt UI 组件需要的轻量类型放 `src/types/components/`，避免直接依赖从 `.vue` 重导出的类型。
- Tailwind CSS v4 多个工具类用语义化 class 收拢，在组件的 `<style scoped>` 中使用 `@reference "@/app/styles/main.css";` 和分组换行的 `@apply`。Tailwind 指令放在 CSS 中，避免与 SCSS 混用。
- 其他 AI 协作文档和辅助资料放在 `docs/`，项目根目录不新增专用 Agent 目录。
