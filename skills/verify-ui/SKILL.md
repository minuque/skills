---
name: verify-ui
description: 改完界面后自己截图、看图、修瑕疵，再交一页可裁决的 UI Review。Use after changing any visible UI (web, desktop, mobile), or when the user says "verify-ui"、"截图自验"、"看看界面效果"、"改前改后对比"。
---

# 界面自验

改了看得见的界面，就要看过真实截图再说完成。编译通过、测试通过都不算看过。

## 1. 找截图通道

按顺序找，用第一个能用的：

1. 项目自己的命令：`package.json` 里的 `verify:ui`，或 `AGENTS.md`、`CLAUDE.md`、`README` 写明的截图方式。先看它的 `--help`。
2. Web 项目：用手头的浏览器工具打开开发服务器，固定视口后截图。
3. 原生桌面或移动项目：用项目内的自动化、预览或模拟器工具。

不连接用户正在用的应用实例。自己另开一个隔离的，用完按 PID 关掉。没有可用通道就直说，不为此装依赖。

## 2. 截图

1. 动手前先拍改前图。项目命令支持 `--baseline` 就用它；已经改了，就用项目的 `--diff` 从旧提交取图。拿不到改前图就只交改后图，不要拿别的图充数。
2. 改完拍改后图，默认深浅两套主题。项目只有一套就拍一套。
3. 改前改后用同样的窗口尺寸、数据和操作步骤。
4. 改动涉及弹层、悬停、空状态、报错、长文本时，把对应状态也拍下来。如果项目命令支持批量清单（如 `--batch <plan.json>`），把多组状态写进一份清单一次跑完并自动汇总 `review.html`，不要循环串行多次调用再手动拼接 `manifest.json`。

## 3. 看图自查

用读图工具逐张打开原图，对着查：

- 对齐：边缘、基线、间距是否一致，有没有错位。
- 溢出：文字有没有被截断、重叠、撑破容器，有没有多余的滚动条。
- 对比度：深浅主题下的文字、图标、边框、选中态是否都看得清。
- 层次与留白：主次是否清楚，疏密是否合理。
- 规范：是否符合项目的设计文档和相邻界面的写法。
- 回归：没打算改的地方有没有变。

发现问题先修，再重拍重看，直到没有明显瑕疵。拿不准的取舍留给用户裁决。

**看不了图时**：不要说「看起来没问题」。能委派就交给有视觉能力的模型，把截图路径和上面的清单给它；不能委派就把两套主题的图和 Review 页交给用户，并说明自己没看过图。

## 4. 生成 Review 页

明确的小 UI Bug 修复（如单处错位、截断、对比度），看图自查确认修好后直接贴改前改后图即可，不必强出 Review 页；涉及多状态回归、视觉取舍或较大幅度改动时再生成 Review 页。

项目命令已经产出 `review.html` 就直接用。否则写一份 `manifest.json`：

```json
{
  "title": "设置页改版",
  "generatedAt": "2026-01-01T08:00:00Z",
  "items": [
    {
      "id": "settings-general",
      "title": "设置 · 通用",
      "scale": 2,
      "before": { "light": "before/light.png", "dark": "before/dark.png" },
      "after": { "light": "after/light.png", "dark": "after/dark.png" }
    }
  ]
}
```

`scale` 是截图的像素倍率，1 倍可省略；页面会自动显示布局尺寸，不用写进 `subtitle`。`before` 可省略，`light` 和 `dark` 至少有一个，`id` 不能重复。图片路径相对 `manifest.json`，会嵌进页面。然后运行（路径相对本 skill 目录）：

```sh
node scripts/render-review.mjs <manifest.json> <output.html>
```

## 5. 交付

- 有 Magpie：用 `publish_artifact` 发布 HTML，声明 `capabilities: {"db": {}, "comments": {}}`。读反馈时两处都要读：用 `artifact_data` 读 `reviews` 集合里的裁决，用 `artifact_comments` 读图上的图钉批注。
- 没有 Magpie：打开本地 `review.html`。裁决存在浏览器里，请用户点「复制反馈」贴回来。

截图里有隐私或未公开内容时，不要发到公开链接。

回复里只说：改了什么、看了哪些状态、修掉了什么、还有什么要用户定，再附上 Review 页。用户标了 `Needs work` 的，按意见改完，从第 2 步重来。
