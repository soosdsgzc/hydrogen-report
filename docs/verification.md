# 氢研 · 怎样验证续写保留了前六章

[返回项目](../README.md) · [状态与存储](architecture.md) · [测试源码](../tests/workspace.test.mjs)

## 可重复的检查

从根目录安装依赖并运行 `npm run build` 后，执行 `npm test`。本版 5 项通过。关键路径使用可控时钟，避免靠肉眼判断进度条。

| 检查 | 预期 |
| --- | --- |
| 读取鄂尔多斯初始数据 | 6 个章节已有正文。直接导出返回 `incomplete` |
| 启动续写 | 返回序列 `[7, 8, 9]`。重复启动返回 `generation_running` |
| 模拟经过 750 毫秒 | 已有 7 章正文 |
| 在同一会话重新加载模块，再推进 2 秒 | 报告完成，前六章与初始快照逐项相同 |
| 再次请求全部生成 | 返回空序列，不重写九章 |
| 指定第 4 章，完成后再指定第 10 章 | 前者只处理第四章，后者返回 `invalid_input` |

## 检查导出文件

打开[鄂尔多斯示例](https://soosdsgzc.github.io/hydrogen-report/?report=erdos)并完成续写，导出到本地。直接用文档编辑器打开文件，确认目录能看到九个章名，正文第七章为「财务评价」，第九章为「结论与建议」。

如果本机有 Python 3，可以把刚下载的示例临时命名为 `example.docx`，在文件所在目录运行下面的只读检查。脚本只输出章数和章名。

```sh
python3 - <<'PY'
from zipfile import ZipFile
from xml.etree import ElementTree as ET
w = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
with ZipFile('example.docx') as doc:
    assert doc.testzip() is None
    assert {'word/document.xml','word/styles.xml','word/footer1.xml'} <= set(doc.namelist())
    root = ET.fromstring(doc.read('word/document.xml'))
    titles = []
    for p in root.iter(w+'p'):
        style = p.find(w+'pPr/'+w+'pStyle')
        if style is not None and style.get(w+'val') == 'Heading1':
            titles.append(''.join(t.text or '' for t in p.iter(w+'t')))
    assert len(titles) == 9
    assert '财务评价' in titles[6] and '结论与建议' in titles[8]
    print(len(titles), titles[6], titles[8])
PY
```

预期输出为 `9 第七章 财务评价 第九章 结论与建议`。该检查只验证导出的文件结构与章节顺序。

## 新建报告和手机端

- 使用[工作台](https://soosdsgzc.github.io/hydrogen-report/)里的储运示例，核对客户为「待补充」。空输入或超长描述不应创建报告。
- 修改第一章的小节顺序，保存再确认。确认后不能继续改大纲，导出文件应保留调整后的顺序。
- 在[手机布局](mobile.png)下核对报告名、章节和导出操作。需要长期保留的内容应以下载的工作稿为准。

模板文本用于操作演示。报告结构正确不能证明可研数据有效。
