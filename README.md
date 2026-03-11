# 软件开发需求收集系统
轻量级需求收集表单系统，基于 SvelteKit 构建，支持多语言切换与 PDF 导出功能。

## 核心特性
- 响应式 Flex 布局
- 中英文双语切换
- 基于表单完成度的动态题量计算
- 表单数据一键生成 PDF 报告

## 技术栈
- **框架**：Sveltekit
- **表单**：Formsnap、Superforms、Zod4
- **样式**：TailwindCSS
- **UI 组件**：Shadcn-UI、Lucide Icon
- **PDF 生成**：html2canvas-pro、jsPDF
- **测试**：Vitest

## 快速启动
1. 安装依赖
   ```bash
   npm install
   ```
2. 启动开发服务
   ```bash
   npm run dev -- --open
   ```

## 表单校验规则
- **情景一**：直接点击提交会校验表单，提示填写必填项，表单无法提交
- **情景二**：
  - 填写完必填项，若“是否有使用软件经验”选择“否”，则提交表单，行程结束
  - 填写完必填项，若“是否有使用软件经验”选择“是”，“感兴趣内容”则变成必选项，需至少选择一项进行回答
- **情景三**：除上述情景，其它问题为可选回答
- **情景四**：必选项填写完毕，可以在任何时候点击”提交“进行预览，并可以点击生成PDF

## 核心文件说明
| 文件路径 | 说明 |
|----------|------|
| `src/routes/+layout.svelte` | 外层 HTML 框架 |
| `src/routes/layout.css` | 主要样式文件 |
| `src/routes/+page.svelte` | 主表单页面 |
| `src/routes/page.svelte.test.ts` | 表单测试文件 |
| `src/lib/schemas/form.ts` | 数据字典与表单校验规则 |
| `messages/zh.json` | 中文i18n文件 |
| `messages/en.json` | 英文i18n文件 |

## 已用 UI 组件
button、checkbox、dialog、form、input、label、progress、radio-group、select