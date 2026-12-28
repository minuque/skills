import assert from "node:assert/strict"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"

import { renderShowHtml } from "./render-show.mjs"

test("renders compare mode with multiple groups, comment targets, and Magpie db collection", () => {
  const html = renderShowHtml({
    title: "输入框方案对比",
    mode: "compare",
    groups: [
      {
        id: "toolbar",
        title: "底部工具栏",
        layout: "side",
        options: [
          { id: "compact", title: "紧凑单行", summary: "信息密度最高", html: "<div class='demo'>A</div>" },
          { id: "split", title: "双行分栏", html: "<div class='demo'>B</div>" },
        ],
      },
      {
        id: "queue",
        title: "待发队列",
        options: [{ id: "tray", title: "托盘式", html: "<div>Tray</div>" }],
      },
    ],
  })

  assert.match(html, /data-single="false"/)
  assert.match(html, /data-comment-target="toolbar\/compact"/)
  assert.match(html, /data-comment-target="toolbar\/split"/)
  assert.match(html, /show-decisions\//)
  assert.match(html, /LXGW WenKai/)
  assert.match(html, /JetBrains Mono/)
  assert.match(html, /data-uncommentable/)
})

test("renders single-group compare mode with collapsed sidebar and external htmlFile", () => {
  const dir = mkdtempSync(join(tmpdir(), "show-me-test-"))
  try {
    writeFileSync(join(dir, "a.html"), "<p>Fragment A</p>")
    writeFileSync(join(dir, "extra.css"), ".demo{color:red}")
    const html = renderShowHtml(
      {
        title: "单组选型",
        cssFile: "extra.css",
        options: [{ id: "a", title: "方案 A", htmlFile: "a.html" }],
      },
      { baseDir: dir },
    )
    assert.match(html, /data-single="true"/)
    assert.match(html, /<p>Fragment A<\/p>/)
    assert.match(html, /\.demo\{color:red\}/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("renders steps mode and escapes script closing tags safely", () => {
  const html = renderShowHtml({
    title: "通信链路",
    mode: "steps",
    script: "window.ShowKit.onReplay(() => console.log('</script>'))",
    steps: [
      { id: "s1", group: "启动", title: "建立 WS", html: "<svg></svg>" },
      { id: "s2", group: "运行", title: "流式推送", html: "<svg></svg>" },
    ],
  })
  assert.match(html, /"mode":"steps"/)
  assert.match(html, /data-comment-target="s1"/)
  assert.doesNotMatch(html, /console\.log\('<\/script>'\)/)
})

test("rejects duplicate group or option ids", () => {
  assert.throws(
    () =>
      renderShowHtml({
        title: "重复测试",
        groups: [
          { id: "g1", title: "A", options: [{ id: "o1", title: "1", html: "" }] },
          { id: "g1", title: "B", options: [{ id: "o1", title: "1", html: "" }] },
        ],
      }),
    /重复/,
  )
})
