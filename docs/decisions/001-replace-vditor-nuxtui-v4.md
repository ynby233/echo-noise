# ADR 001：Vditor → TipTap，Nuxt UI v2 → v4 一体迁移

**状态：** 已完成（阶段 1）
**完成日期：** 2026-12-01

## 背景

当前前端存在两个独立但相关的技术债：

**问题 A：Vditor 维护成本**
- 15 个直接依赖文件（`VditorEditor.vue`、`utils/editor-dom-session.ts` 等）
- 超过 170 个 Vditor 相关提交，主要是 IME/表格/附件的反复修复
- 每次构建需执行 `patch-vditor-task.mjs` 修复上游 bug（大小写比较错误）
- 根本原因：Vditor 在 `contenteditable` API 上实现完整 Markdown IDE，
  该 API 在各浏览器上行为不一致，中文 IME 和表格单元格尤为复杂

**问题 B：Nuxt UI v2 覆盖问题**
- v2 组件直接在 DOM 元素上输出 Tailwind 功能类（如 `bg-white`）
- 覆盖这些类的唯一手段是 `!important`，导致全项目约 1100 处 `!important`
- 根本原因：v2 的主题定制机制不支持 CSS 变量级别的覆盖

## 决策

将两个问题合并为一次迁移，分三个独立 PR 顺序执行：

**PR 1（渲染端）：** MarkdownRenderer.vue 从 Vditor.preview() 切换到 markdown-it
**PR 2（框架）：** Nuxt UI v2 → v4，Tailwind v3 → v4，843 处组件调用适配
**PR 3（编辑器）：** VditorEditor.vue 替换为 Nuxt UI v4 内置 UEditor（TipTap）

三个 PR 顺序依赖：PR1 先行验证渲染兼容性，PR2 完成框架升级，PR3 完成编辑器迁移。

## 选择 TipTap 的理由

TipTap 基于 ProseMirror 文档模型，不使用 contenteditable 的原生 DOM 编辑模式，
从根本上绕开了 Vditor 的 IME/表格问题。
Nuxt UI v4（4.3+）内置 `UEditor` 组件，底层即 TipTap，无需额外集成。

## 存储格式

迁移前后均为 Markdown 字符串。
TipTap 通过 `@tiptap/extension-markdown` 保证 Markdown 输入/输出。
后端 API 和数据库结构不变。

## 约束

- 附件标记（音频/图片/文件）必须字节级兼容，迁移时验证
- 现有笔记在新渲染器下输出须与旧渲染器视觉一致（PR 1 验收条件）
- 中文 IME 连续输入、撤销/重做、任务列表回车须覆盖测试（PR 3 验收条件）

## PR 1 详细步骤

1. 安装 `markdown-it` 和 `@types/markdown-it`
2. 新建 `web/utils/markdown-renderer-engine.ts`，
   用 markdown-it 实现与 Vditor.preview() 等价的渲染输出
3. 对比验证：用测试站现有笔记，逐条对比两种渲染器的 HTML 输出
4. `MarkdownRenderer.vue` 切换到新渲染器
5. 删除 `web/utils/vditor-preview.ts` 和 `web/utils/markdown-preview-runtime.ts`
6. 核查 `web/utils/rendered-attachment.ts` 中的附件标记正则
   对 markdown-it 输出是否兼容

验收：`npm test` 通过，测试站中所有现有笔记渲染输出与迁移前视觉一致。

## PR 2 详细步骤

1. 升级 `@nuxt/ui` 到 v4（同时会升 Tailwind 到 v4）
2. 按 https://ui.nuxt.com/docs/getting-started/migration/v3 迁移指南
   逐模块替换组件 API
3. 在 `nuxt.config.ts` 中配置 Nuxt UI v4 theme，
   将 `--ui-primary` 对应到 `tokens.css` 的 `--en-brand-500`
4. 删除 `web/tailwind.config.js`（v4 用 CSS `@theme` 替代）
5. 清理 `tailwind.css` 和 `admin.css` 中被 UI v4 token 覆盖的 `!important`

验收：`nuxi typecheck` 通过，`npm test` 通过，
后台所有页面在明暗两种主题下视觉无回退。

## PR 3 详细步骤

1. 新建 `web/components/index/NoteEditor.vue`，
   用 `<UEditor>` 实现与 `VditorEditor.vue` 等价的 `v-model` 接口
2. 配置 `@tiptap/extension-markdown` 保证 Markdown 输入/输出
3. 附件插入（音频/图片/文件）改用 TipTap 自定义节点扩展
4. `AddForm.vue` 切换到 `NoteEditor.vue`
5. 删除 `web/utils/editor-dom-session.ts`、`vditor-lifecycle.ts`、
   `vditor-table-attachment.ts`、`sticky-editor-toolbar.ts`
6. 删除 `web/scripts/patch-vditor-task.mjs`
7. 移除 `package.json` 中的 `prebuild`、`predev`、`pregenerate` 钩子

验收：中文 IME 无乱序，表格单元格可正常编辑，
附件插入后 Markdown 格式字节兼容，
`npm test` 通过，
浏览器中执行：连续中文输入、撤销/重做、任务列表回车、表格内编辑。
