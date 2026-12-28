import assert from "node:assert/strict"
import test from "node:test"

import {
  appendToQuiet,
  buildInboxRow,
  extractLogExcerpt,
  formatTimestamp,
  parseArgs,
} from "./piggy-inbox.mjs"

test("parseArgs supports leading type alias and flags", () => {
  const parsed = parseArgs(["bug", "切会话时", "白屏", "--logs", "always", "--source", "piggy"])
  assert.equal(parsed.type, "报错")
  assert.equal(parsed.title, "切会话时 白屏")
  assert.equal(parsed.logs, "always")
  assert.equal(parsed.source, "piggy")
})

test("extractLogExcerpt stays quiet in auto mode when no error signal exists", () => {
  const infoOnly = "server started on 127.0.0.1:4123\nsession synced ok\n"
  assert.deepEqual(extractLogExcerpt(infoOnly, { mode: "auto" }), {
    excerpt: "",
    hasError: false,
  })
  const forced = extractLogExcerpt(infoOnly, { mode: "always" })
  assert.equal(forced.hasError, false)
  assert.match(forced.excerpt, /session synced ok/)
})

test("extractLogExcerpt captures recent stack excerpt around error signal", () => {
  const sample = [
    "boot ok",
    "session_start",
    "extension error: stale ctx",
    "  at PiHostSession.yieldSession (session-runtime.js:649)",
    "next line",
  ].join("\n")
  const got = extractLogExcerpt(sample, { mode: "auto", maxChars: 120 })
  assert.equal(got.hasError, true)
  assert.match(got.excerpt, /extension error: stale ctx/)
  assert.ok(got.excerpt.length <= 120)
})

test("buildInboxRow infers type and composes context fields cleanly", () => {
  const now = new Date(2026, 11, 28, 9, 5)
  const row = buildInboxRow(
    { title: "希望侧边栏支持折叠分组", logs: "auto", source: "piggy", context: "session=abc" },
    { now, gitRef: "main@1234567", logText: "all normal\n" },
  )
  assert.equal(row.类型, "想法")
  assert.equal(row.状态, "待看")
  assert.equal(row.时间, formatTimestamp(now))
  assert.equal(row.现场, "ref: main@1234567\n\nsession=abc")
})

test("appendToQuiet passes JSON rows through stdin", () => {
  const calls = []
  const fakeExec = (cmd, args, opts) => {
    calls.push({ cmd, args, opts })
    return "added r1"
  }
  const out = appendToQuiet({ 标题: "测试", 状态: "待看" }, { doc: "Piggy 收件箱", exec: fakeExec })
  assert.equal(out, "added r1")
  assert.equal(calls.length, 1)
  assert.equal(calls[0].cmd, "quiet")
  assert.deepEqual(calls[0].args, ["table", "add", "Piggy 收件箱", "--rows", "-"])
  assert.deepEqual(JSON.parse(calls[0].opts.input), [{ 标题: "测试", 状态: "待看" }])
})
