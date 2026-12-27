# 氢研 · 报告状态和章节队列

[返回项目](../README.md) · [验证续写与导出](verification.md)

## 两种状态各管什么

报告记录整体阶段。章节分别记录「未开始」「生成中」「已完成」等状态。示例一打开就可能有六章正文和三章空白，报告仍在正文阶段，但此时没有任务在跑。界面根据 [`summarizeChapters` 与 `bodyStatus`](../src/lib/chapter-progress.ts) 决定显示「待继续」还是「正在生成」。

```mermaid
stateDiagram-v2
    [*] --> Draft
    state "待生成大纲" as Draft
    state "大纲待确认" as Review
    state "正文待生成" as Ready
    state "待继续" as Resume
    state "正在生成" as Running
    state "已完成" as Done
    state "Word 工作稿" as File
    Draft --> Review : 生成九章大纲
    Review --> Review : 编辑与保存
    Review --> Ready : 确认并锁定
    Ready --> Running : 安排正文
    [*] --> Resume : 打开部分完成的示例
    Resume --> Running : 仅安排剩余章
    Running --> Done : 所有章节就绪
    Done --> Running : 指定一章重做
    Done --> File : 检查九章正文并导出
```

## 入口和限制

[`reportsApi`](../src/lib/api/index.ts) 是一组浏览器内的异步函数。下列方法都在本地工作。

| 方法 | 写入或返回 | 关键限制 |
| --- | --- | --- |
| `create(text)` | 项目字段与报告编号 | 去除首尾空白后 10–2,000 字符，当前标签最多新建 20 份 |
| `generateOutlineStream(id, options)` | 按章回传模板内容并保存大纲 | 可以中断，已确认大纲不可重建 |
| `updateOutline(id, outline)` | 清理空白、保存编辑结果 | 正好九章，章标题最多 100 字，每章最多 30 个小节，每个小节标题最多 160 字 |
| `confirmOutline(id)` | 创建章节记录 | 已有章节时禁止再次修改大纲 |
| `generateChapters(id, seq?)` | 启动任务并返回本次涉及的序号 | 有活动任务时拒绝重复启动 |
| `exportDocx(id)` | 文件名和 Blob | 九章必须全部处于已完成状态且有正文 |

## 以第七章为起点

1. **选章节**　未传序号时，过滤掉已完成的章。鄂尔多斯的任务只记录 `[7, 8, 9]`。若明确传入 4，则只重做第四章。
2. **记起点**　`run` 保存开始时间和有序章号。选中的章进入生成状态，界面把序号最小的一章作为当前章，其余按队列展示。
3. **读取进度**　调用 `list` 或 `get` 时，`tick` 用已过时间除以 720 毫秒并向下取整，结算到期章节。只处理仍在生成的目标章。720 毫秒是演示节奏，不能用来估计真实模型的耗时。
4. **恢复**　进度在可用时写入 `sessionStorage`。同一标签刷新后读取队列和起点，按时间结算。存储受限时仅在内存中保留。关闭标签前应导出工作稿。
5. **结束**　任务完成即清除 `run`。九章齐全时报告变成「内容已生成」。调用「恢复示例」会用四份初始报告替换内置记录，新建报告保留。

## Word 文件里有什么

[`exportDocument`](../src/lib/word.ts) 将章节内容解析为标题和正文，转义特殊字符，再构建 OOXML。`fflate` 在浏览器中压缩各部件，最后由 [download.ts](../src/lib/download.ts) 发起下载。

| 包内文件 | 用途 |
| --- | --- |
| `word/document.xml` | 封面信息、静态目录、九个一级标题和正文 |
| `word/styles.xml` | 正文、章与小节标题样式 |
| `word/footer1.xml` | 页脚 |
| `[Content_Types].xml` 和两份关系文件 | 声明文档类型与部件的连接 |

目录以普通段落写入。导出后如果在 Word 里大幅调整章节，记得同时更新目录文字。
