<div align="center">

<img width="62" src="assets/brand.svg" alt="氢研">

# 氢研

**一份九章的氢能可研报告写到第六章，怎么接着写？**

[打开工作台](https://soosdsgzc.github.io/hydrogen-report/) · [从第七章继续](https://soosdsgzc.github.io/hydrogen-report/?report=erdos) · [下载离线演示](https://github.com/soosdsgzc/hydrogen-report/raw/refs/heads/main/index.html) · [返回主页](https://github.com/soosdsgzc)

<a href="https://soosdsgzc.github.io/hydrogen-report/"><img src="docs/workspace.png" width="820" alt="氢研工作台。鄂尔多斯示例已写完六章，还剩三章"></a>

</div>

## 接着写一份报告

打开[鄂尔多斯示例](https://soosdsgzc.github.io/hydrogen-report/?report=erdos)，先读一眼第六章「投资估算与资金筹措」，再点「继续生成剩余 3 章」。进度从 6/9 到 9/9，前六章保持原样。完成后点 **导出 Word**，用文档编辑器打开下载的 .docx，检查目录、第七章和第九章。

要再试一次，回到工作台，点右上角的「研」，选「恢复示例」。四份内置报告会回到初始进度，自己新建的报告会保留。

| 想试的操作 | 打开哪一份 | 可以看到什么 |
| --- | --- | --- |
| 续写 | [鄂尔多斯风光制氢](https://soosdsgzc.github.io/hydrogen-report/?report=erdos) | 从第七章开始，保留前六章 |
| 审大纲 | [张家口绿氢制备](https://soosdsgzc.github.io/hydrogen-report/?report=zhangjiakou) | 改章标题，拖动小节排序，保存后再确认 |
| 看进度 | [包头风光储氢](https://soosdsgzc.github.io/hydrogen-report/?report=baotou) | 从 3/9 开始，切回「我的报告」查看进度 |
| 直接导出 | [东营综合加氢站](https://soosdsgzc.github.io/hydrogen-report/?report=dongying) | 查看完整九章，下载可编辑的 Word 工作稿 |

<details>
<summary>查看续写前后的实机画面</summary>

![示例报告已完成六章，可继续生成剩余三章](docs/resume.png)

![九章完成，点击导出 Word 后开始下载文件](docs/export.png)

</details>

## 从一句需求开始

在[工作台](https://soosdsgzc.github.io/hydrogen-report/)点「氢能储运」，输入框会带入一条虚构的项目需求。

> 拟在河北张家口建设绿氢储运中心，采用高压气态储氢及长管拖车运输，日配送能力 5 吨。

点「开始编制报告」，核对地点、路线和规模。描述里没提客户，界面会标为「待补充」。确认后，九章大纲逐条出现。

![核对张家口储运项目的地点、技术路线和日配送能力，客户待补充](docs/review.png)

在第一章把「项目概况」改为「项目概况与范围」，试着把「编制依据」移到第一项。可以先保存，再确认。确认会锁定大纲并开始编排正文，下载后能在 Word 里找到刚才改过的小标题。

![逐章编辑标题、增删与调整小节顺序，确认后生成正文](docs/outline.png)

## 为什么单独显示「待继续」

报告还有三章没写完，和三章正在生成，是两种状态。只看报告标题旁的进度数字，用户很容易多等几分钟，或以为得从头再来。

- **待继续** 显示已完成多少章、还剩多少章，并明确哪些内容会保留。
- **正在生成** 逐章更新进度，防止同一份报告重复启动。
- **已完成** 可以重做指定章节。全部章节就绪后开放 Word 导出。

## 公开演示范围

这里公开的是独立运行的前端演示及源码。字段识别采用本地规则，大纲和正文来自示例模板。编辑、排序、进度保存和 Word 下载可直接操作。示例内容只用于体验编制流程，不提供工程、审批或投资结论。

- 无需登录或配置模型密钥。所有素材内嵌在单个 HTML 中，没有连接私有服务、模型接口或业务数据库。
- 请使用虚构需求。进度保存在当前标签页的会话存储中，浏览器限制存储时仅在当前页面保留。关闭前请导出需要的文档。
- 用电脑或手机浏览器都可以体验。离线使用时，下载单文件并用浏览器打开即可。

## 本地开发

使用 Node.js 22 或更新版本。仓库保留了可直接打开的 `index.html`。改动源码后执行以下命令。

```sh
npm ci
npm run typecheck
npm run build
npm test
```

| 位置 | 用途 |
| --- | --- |
| [工作台和报告页](src/app/reports) | 新建、检索、审阅与续写 |
| [本地报告状态](src/lib/api/index.ts) | 区分待继续、生成中和已完成，恢复会话进度 |
| [示例项目与章节](src/lib/examples.ts) | 三类需求、四个进度示例和九章模板 |
| [Word 导出](src/lib/word.ts) | 在浏览器里打包文档、样式、页脚和目录 |
| [构建与测试](tests/workspace.test.mjs) | 检查续写、锁定、导出及单文件限制 |

[第三方许可](THIRD_PARTY_LICENSES.txt) · [反馈问题](https://github.com/soosdsgzc/hydrogen-report/issues)
