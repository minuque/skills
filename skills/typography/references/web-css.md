# Web / CSS 排版专项参考

仅在 Web / WebView / HTML-CSS 场景按需查阅。核心排版原则见上级 `SKILL.md`。

## 1. 现代 CSS 排版原语速查

| 场景 | 推荐 CSS | 注意事项 |
| --- | --- | --- |
| 中文正文最大行宽 | `max-width: 40ic;` | 随字号等比缩放，一行稳定约 40 个汉字；降级可用 `40em` |
| 英文正文最大行宽 | `max-width: 65ch;`（45–65ch） | 随字号与字体宽度缩放 |
| 中英/数字自动间距 | `text-autospace: normal;` | Chrome 140+ / Safari 18.4+ / Firefox 145+ 支持；免手敲空格污染复制 |
| 多行标题平衡断行 | `text-wrap: balance;` | 适合 2–4 行标题；落地页标语仍优先按语义手动断行 |
| 正文避孤字（Runt） | `text-wrap: pretty;` | 减少段末单字成行，成本低 |
| 等宽数字 | `font-variant-numeric: tabular-nums;` | 计数器、价格、时间、表格数值必加 |
| 光学对齐（去字身上下留白） | `text-box: trim-both cap alphabetic;` | 按钮、徽标、大号数字居中；注意避免影响文本输入框 |
| 固定词/数值单位防拆行 | `&nbsp;` 或 `white-space: nowrap;` | `nowrap` 仅用于极少固定短词（如产品名/固定文案），不滥用于动态内容 |
| macOS 抗锯齿灰度 | `-webkit-font-smoothing: antialiased;` | 让高分屏浅色/深色反白文字更清爽；按品牌灰度统一全站设置，不局部混用 |

## 2. 段落 Rag 与断行精修

- **左对齐 Rag**：留意行尾是否出现突然凹陷或连续台阶；常规页面用 `text-wrap: pretty` 即可，高精度编辑页/官网可评估 [Good Rag](https://goodrag.design/)。
- **慎用 `text-align: justify`**：浏览器默认逐行贪心断行，在窄列或长词行容易拉出明显“河流”空隙；确实需要两端对齐时，需配合 `hyphens: auto`（并声明正确 `lang`）或整段断行引擎（如 [Justif](https://github.com/lyallcooper/justif)）。
- **固定中文落地页防拆词**：在宽/中/窄三档视口从前往后检查行尾被拆开的词，给关键双字词包 `white-space: nowrap` 后立刻观察后续行自然重排结果，不必把每个词都包死。

## 3. Web 字体加载与防布局偏移（FOUT / CLS）

- **校准后备字体（Fallback Metrics）**：在 `@font-face` 上配 `size-adjust`、`ascent-override`、`descent-override`，让系统后备字体与目标 Web 字体行宽、行高尽量一致，避免加载完成后突然多折一行引起正文跳动。
  - 注：`ascent-override` / `descent-override` 在旧版 Safari 支持较晚，至少保底配好 `size-adjust`。
- **中文字体体积优化**：
  - 静态页/文档/固定文案：按实际字符做子集化（Subset）。
  - 动态内容站点：按 `unicode-range` 分片按需加载。
  - **防单字触发整包下载**：英文页上的语言切换按钮（例如单个「中」字）不要继承中文 Web 字体，单独指定系统字体或改为 SVG。

## 4. 参考延伸

- 来源整理参考：[Notes by Cuvii — 字体排版](https://cuvii.dev/notes/zh/typography/)
- 经典读物：Matthew Butterick《Practical Typography》、W3C《中文排版需求（clreq）》、Nikita Prokopov《Font size is useless; let's fix it》
