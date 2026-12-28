import assert from "node:assert/strict"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"

import { renderShowHtml } from "./render-show.mjs"

test("renders compare mode with pickable, before-after badges, and hidden replay by default", () => {
  const html = renderShowHtml({
    title: "输入框方案对比",
    mode: "compare",
    groups: [
      {
        id: "overview",
        title: "现状总览",
        pickable: false,
        options: [
          { id: "arch", title: "架构图", html: "<div>Arch</div>" },
          { id: "files", title: "文件边界", html: "<div>Files</div>" },
        ],
      },
      {
        id: "diff",
        title: "改前改后",
        kind: "before-after",
        options: [
          { id: "now", title: "旧输入栏", html: "<div>Old</div>" },
          { id: "next", title: "新输入栏", html: "<div>New</div>" },
        ],
      },
      {
        id: "toolbar",
        title: "底部工具栏",
        layout: "side",
        options: [
          { id: "compact", title: "紧凑单行", summary: "信息密度最高", html: "<div class='demo'>A</div>" },
          { id: "split", title: "双行分栏", html: "<div class='demo'>B</div>" },
        ],
      },
    ],
  })

  assert.match(html, /data-single="false"/)
  assert.match(html, /id="replay" class="act" title="快捷键 R" hidden/)
  assert.match(html, /<span class="ba-tag">现在<\/span>/)
  assert.match(html, /<span class="ba-tag after">改后<\/span>/)
  assert.doesNotMatch(html, /data-card-pick="arch"/)
  assert.match(html, /data-card-pick="compact"/)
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
    replayable: true,
    script: "window.ShowKit.onReplay(() => console.log('</script>'))",
    steps: [
      { id: "s1", group: "启动", title: "建立 WS", html: "<svg></svg>" },
      { id: "s2", group: "运行", title: "流式推送", html: "<svg></svg>" },
    ],
  })
  assert.match(html, /"mode":"steps"/)
  assert.match(html, /id="replay" class="act" title="快捷键 R">重播/)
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
