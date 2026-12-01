# Echo-noise 前端架构说明

> 本文描述设计意图。
> 操作说明见 `docs/maintenance.md`，领域术语见 `CONTEXT.md`，部署见 `README.md`。
> 每次重要架构决策在 `docs/decisions/` 追加一条 ADR，不回头补写。

## 权限四级模型

| 级别 | 标识 | 说明 |
|------|------|------|
| 访客 | Guest | 未登录，只读公开内容 |
| 普通用户 | User | 登录，可读写自己的内容 |
| 受托管理员 | Delegated Admin | 被站长按能力逐项授权 |
| 站长 | Primary Admin (ID=1) | 全部权限，不可被委托 |

**能力驱动渲染**：前端导航项和操作按钮按能力渲染，后端独立鉴权。
前端隐藏不是安全边界，后端授权才是最终判定。
能力来源：`config/admin-section-capabilities.json`。
运行时：`web/composables/useAdminCapabilities.ts`。

## 前台布局系统

四种模式，存储在 `localStorage`，桌面/移动端分开保存：

| 模式 | 值 | 说明 |
|------|----|------|
| 三栏 | `three` | 默认 |
| 四栏 | `four` | 计划中，左右侧栏 + 中间双列笔记 |
| 双栏 | `two` | 左侧栏 + 中栏 |
| 单栏 | `single` | 仅中栏，移动端强制此模式 |
| 瀑布流 | `masonry` | 左侧栏 + 无限滚动中栏 |

管理入口：`web/composables/useHomeLayout.ts`。
移动端断点：`≤1024px` 强制 `single`，不跟随桌面偏好。

## 编辑器与正文渲染

`web/components/index/NoteEditor.vue` 封装 Nuxt UI v4 的 `UEditor`。TipTap 和 ProseMirror 负责文档、选区及撤销记录。组件向 `AddForm.vue` 暴露 Markdown 字符串、插入命令和选区接口。草稿、本地缓存和后端笔记内容均使用 Markdown。

正文预览通过 `web/utils/markdown-renderer-engine.ts` 使用 markdown-it 和 highlight.js。`MarkdownRenderer.vue` 在解析后挂载附件、音频、音乐、表格和任务列表的交互。详见 [ADR 001](decisions/001-replace-vditor-nuxtui-v4.md)。

## CSS Token 体系

**单一来源：** `web/assets/css/tokens.css`，所有 `--en-*` 前缀变量。

**使用规则：**
- 所有颜色、圆角、间距、过渡值从 token 文件取值
- 禁止在组件内直接使用颜色字面量（如 `#f97316`、`rgba(249,115,22,0.12)`）
- 前台扩展变量（`--home-*`）应引用 `--en-*` 而非硬编码
- 后台扩展变量（`--admin-*`）同上

**现状（待逐步迁移）：**
- `web/assets/css/tailwind.css` 中的 `--nw-*` 变量尚未引用 token
- `web/assets/css/admin.css` 中的 `--admin-*` 变量尚未引用 token
- 迁移在阶段 2 视觉改造时逐步完成，不要求一次性替换

## 后台模块结构

```
web/components/admin/sections/
  registry.ts            ← section key → 异步组件唯一映射，唯一入口
  AdminSectionHost.vue   ← 加载/失败/重试编排
  [Name]Section.vue      ← 每个后台页面一个文件，独立数据和清理
```

**新增后台页面的正确步骤：**
1. 在 `registry.ts` 注册新的 section key 和异步组件
2. 新建对应的 `[Name]Section.vue` 文件
3. 在 `StatusPanel.vue` 菜单中加入入口
4. 不在 `registry.ts` 以外的地方 import section 组件

## Markdown 存储格式与附件标记

后端存储原始 Markdown 字符串。
编辑器的输入和输出必须是 Markdown，不是 HTML 或 JSON。

`web/utils/media-upload.ts` 生成平台附件链接。标签中的冒号为全角，显示名和 URL 分别保存在方括号和圆括号内。历史笔记还包含标准 Markdown 图片和原始 HTML 媒体。编辑和发布需要保留附件来源及表格中的排列顺序。

```markdown
[图片附件：照片.png](/api/images/example.png)
[视频附件：录像.mp4](/api/video/example.mp4)
[音频附件：录音.webm](/api/audio/example.webm)
[文件附件：报告.pdf](/api/files/example.pdf)
```

## 测试策略

| 类型 | 文件 | 范围 |
|------|------|------|
| 组件逻辑测试 | `web/scripts/*.test.mjs` | Node.js vm 沙箱，直接导入 Vue 组件逻辑 |
| 浏览器行为测试 | `web/scripts/*.browser.cjs` | Playwright + 真实 Chromium |
| Go 单元测试 | `go test ./...` | 后端逻辑 |

**重要**：`.test.mjs` 通过不等于浏览器行为正确，两套测试不能互相替代。
