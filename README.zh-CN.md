# Wear M3E for Vue

[English](README.md)

适用于圆形手表 WebView 的 Vue 3 和 TypeScript 组件库，参考 Wear Material 3 Expressive 与 AndroidX Wear Compose。包含滑动分页、弧形时间与指示器、随滚动变形的列表、触控控件、对话框和选择器。

## 快速开始

使用 Node.js 24 与 Corepack。Corepack 会读取 `package.json` 中指定的 pnpm 版本。

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm build
corepack pnpm demo
```

打开[四页示例](http://127.0.0.1:5173/)。在另一个终端运行 `corepack pnpm catalog`，再打开[组件目录](http://127.0.0.1:5174/)。修改库源码后需重新构建。

要在另一个 Vue 3 项目中使用，请安装 npm 包并导入样式。

```sh
corepack pnpm add @hanhanawa/wear-m3e-vue
```

```ts
import { WearScaffold, WearTimeText, WearPager } from "@hanhanawa/wear-m3e-vue";
import "@hanhanawa/wear-m3e-vue/style.css";
```

## 默认外观

组件绘制层现已对齐固定的 Wear Material 3 Token 与几何约定，默认外观因此变化：
色板改用 Wear Token 数值并补全 surface 与强调色角色，行按钮主标签为 15sp、
次标签 13sp，进度环的活动弧与剩余轨道之间保留真实间隙，横条进度为 12dp 并带
独立终点圆点，split 行显示两种不同容器色，禁用状态分层解析而不再整体降低透明度。
如需保留原有配色，请自行传入 `colors`；迁移说明见修复记录。

0.2 版本加入跟随手势的转场、按压反馈，修正 EdgeButton 和对话框排版，并区分
Picker 的活动列。列表默认边缘缩放改为较轻的 0.9。Alert 默认使用图标按钮对
（`layout="stack"` 保留文字操作）；结果提示默认持续 4000ms，不显示关闭行
（传入 `close-label` 可显示关闭按钮）。

## 指南

- [接入方式与 WebView 宿主](docs/integration.md)
- [组件参考与目录](docs/components.md)
- [审计修复记录](docs/remediation.md)
- [开发、CI 与已验证的包归档](docs/development.md)
- [设计来源与浏览器兼容性](SOURCES.md)
- [Apache-2.0 许可证](LICENSE)
