<div align="center">

<img src="assets/brand.svg" alt="氢研 · 氢能可研报告工作台" width="76">

# 氢研

**氢能可研报告写到第六章，接着写完后三章，导出 Word。**

<img src="docs/stack.svg" width="437" alt="React 19 · TypeScript · OOXML · 5 tests"><br>
<sub>项目更新于 2026-12-27 20:12（北京时间）</sub>

**[从第七章继续 ↗](https://soosdsgzc.github.io/hydrogen-report/?report=erdos)** · [工作流程](#工作流程) · [产品复盘](https://github.com/soosdsgzc/soosdsgzc/blob/main/projects/hydrogen.md)<br>
[技术实现](#技术实现) · [快速开始](#快速开始) · [下载离线版](https://github.com/soosdsgzc/hydrogen-report/raw/refs/heads/main/index.html)

</div>

## 操作演示

[打开鄂尔多斯示例](https://soosdsgzc.github.io/hydrogen-report/?report=erdos)，先读第六章「投资估算与资金筹措」。点「继续生成剩余 3 章」，等进度从 **6/9** 走到 **9/9**，再导出 Word。对照第六章和第七章，看看哪些文字保留了，哪些是这次补上的。

[![鄂尔多斯示例从六章继续，依次完成财务评价、风险分析与结论，九章齐全后导出 Word](docs/demo.gif)](https://soosdsgzc.github.io/hydrogen-report/?report=erdos)

[工作台](docs/workspace.png) · [续写前](docs/resume.png) · [导出后](docs/export.png)<br>
[手机实机图](docs/mobile.png) · [直接下载示例工作稿](https://soosdsgzc.github.io/assets/work/hydrogen-sample.docx)

> 公开版在浏览器内用规则解析虚构需求，用模板填充章节。大纲编辑、续写、进度恢复和 Word 下载均可操作。示例没有接入模型、工程数据库或真实项目资料，内容不能用于工程论证、审批或投资决策。

## 工作流程

![新建报告先核对大纲，续写已有报告只处理未完成的章节。可单独重做一章，九章都有正文后才能导出 Word](docs/workflow.svg)

### 同样是 6/9，应该等还是点继续？

| 看到的状态 | 系统里发生了什么 | 下一步 |
| --- | --- | --- |
| 待继续 | 六章已完成，三章未开始，没有运行任务 | 点「继续生成剩余 3 章」 |
| 正在生成 | 已有任务，正在处理第七章「财务评价」 | 查看当前进度，可切回「我的报告」 |
| 已完成 | 九章均已完成 | 通读正文，按需重做某一章或导出 Word |

点继续只会排入 **第七章财务评价、第八章风险分析与对策、第九章结论与建议**。前六章不进本次队列。想再试一次，回工作台打开右上角的「研」，选「恢复示例」。这会重置四份内置报告，保留自己新建的报告。

## 四份可以直接打开的报告

| 入口 | 初始状态 | 建议检查 |
| --- | --- | --- |
| [张家口绿氢制备](https://soosdsgzc.github.io/hydrogen-report/?report=zhangjiakou) | 大纲待确认 | 改标题、调整小节顺序，保存后再确认 |
| [包头风光储氢](https://soosdsgzc.github.io/hydrogen-report/?report=baotou) | 已完成 3 章 | 接着写，切回工作台查看进度 |
| [鄂尔多斯风光制氢](https://soosdsgzc.github.io/hydrogen-report/?report=erdos) | 已完成 6 章 | 对照续写前后的第六章，检查是否原样保留 |
| [东营综合加氢站](https://soosdsgzc.github.io/hydrogen-report/?report=dongying) | 9 章齐全 | 下载可编辑的 Word 文件，查看目录和正文 |

## 从一条需求开始

在[工作台](https://soosdsgzc.github.io/hydrogen-report/)选择「氢能储运」，带入下面这条虚构需求。

> 拟在河北张家口建设绿氢储运中心，采用高压气态储氢及长管拖车运输，日配送能力 5 吨。

1. **核对信息**　点「开始编制报告」，核对地点、技术路线与规模。原文没有提供客户，界面显示「待补充」。
2. **编辑大纲**　将「项目概况」改成「项目概况与范围」，把「编制依据」移到第一项。先保存，再确认。确认后大纲锁定。
3. **验收交付**　正文完成后下载 .docx，用文档编辑器搜索新标题，核对第一章的小节顺序。目录以静态段落写入，正文保留标题样式。

<details>
<summary>展开查看信息核对和大纲编辑的实机画面</summary>

![核对储运需求的地点、路线和配送能力，客户待补充](docs/review.png)

![九章大纲可以调整小节顺序并修改标题](docs/outline.png)

</details>

## 技术实现

| 层次 | 入口 | 职责 |
| --- | --- | --- |
| 交互 | React 19 · TypeScript · [报告工作台](src/app/reports) | 新建、检索、编辑大纲、阅读正文与查看进度 |
| 本地数据 | [examples.ts](src/lib/examples.ts) · [outline.ts](src/lib/outline.ts) | 解析项目字段，生成九章模板并校验编辑内容 |
| 任务 | [api/index.ts](src/lib/api/index.ts) · [chapter-progress.ts](src/lib/chapter-progress.ts) | 记录章节序号和起始时间，用章节状态决定是否可以继续 |
| 文档 | [word.ts](src/lib/word.ts) · [download.ts](src/lib/download.ts) | 生成 Office Open XML，用 fflate 打包正文、目录、样式和页脚 |
| 构建 | [build.mjs](build.mjs) | esbuild 与 Tailwind CSS 生成可离线打开的单文件 |

[技术详解与状态图](docs/architecture.md) · [产品复盘](https://github.com/soosdsgzc/soosdsgzc/blob/main/projects/hydrogen.md)

<details>
<summary>目录结构 · 从报告界面找到章节状态</summary>

```text
hydrogen-report/
├── src/
│   ├── app/reports/              工作台、报告列表和阅读页
│   ├── components/               大纲编辑器、章节与正文
│   └── lib/
│       ├── examples.ts           示例项目、字段规则和模板
│       ├── api/index.ts          本地任务及会话恢复
│       ├── chapter-progress.ts   从章节推导界面状态
│       └── word.ts               打包 Word 工作稿
├── assets/                       界面图标与封面
├── tests/workspace.test.mjs      报告与构建测试
├── docs/                         实机图、状态说明和验收
└── build.mjs / index.html        构建脚本和离线演示
```

</details>

## 快速开始

**直接使用**　在线体验或下载页首的离线版，在电脑或手机浏览器打开。无需账户或密钥。进度优先写入当前标签页的会话存储，存储不可用时仅保存在页面内。关闭前请下载需要的文档。

**从源码构建**　建议使用 Node.js 22.13 或更新版本。

```sh
git clone https://github.com/soosdsgzc/hydrogen-report.git
cd hydrogen-report
npm ci
npm run typecheck
npm run build
npm test
```

输出是根目录的 `index.html`。要改四份示例的初始进度或模板，请编辑 [examples.ts](src/lib/examples.ts) 后重新构建。

## 测试与验收

[5 项自动化测试](tests/workspace.test.mjs) 覆盖示例隔离、续写与恢复、输入限制、大纲锁定和 Word 导出、独立构建。下方命令专门验证只补第 7–9 章、拒绝重复启动，并对前六章做完整比较。

```sh
node --test --test-name-pattern="resume only" tests/workspace.test.mjs
```

[验收清单与文档检查](docs/verification.md) · [第三方许可](THIRD_PARTY_LICENSES.txt) · [反馈](https://github.com/soosdsgzc/hydrogen-report/issues) · [个人主页](https://github.com/soosdsgzc)
