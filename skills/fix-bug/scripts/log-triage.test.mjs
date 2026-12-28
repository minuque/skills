import assert from "node:assert/strict"
import test from "node:test"

import { splitLogBlocks, triageLogEntries } from "./log-triage.mjs"

test("ignores non-error info chatter and clusters duplicate stack blocks", () => {
  const sample = [
    "[rtk] rtk binary not found in PATH — extension disabled",
    "[rtk] rtk binary not found in PATH — extension disabled",
    "POST /api/v1/logout failed: CredentialSynchronizationError: sync failed",
    "    at ModelRuntime.sync (file:///a/model-runtime.js:443:19)",
    "    at handler (file:///a/model-runtime.js:633:24) {",
    "  providerId: 'openrouter'",
    "}",
    "POST /api/v1/logout failed: CredentialSynchronizationError: sync failed",
    "    at ModelRuntime.sync (file:///a/model-runtime.js:443:19)",
    "    at handler (file:///a/model-runtime.js:633:24) {",
    "  providerId: 'openrouter'",
    "}",
    "extension error: {",
    "  extensionPath: 'C:\\\\ext\\\\pi-cached-compaction\\\\index.ts',",
    "  error: 'This extension ctx is stale after reload. Extra details.',",
    "  stack: 'Error: stale\\n    at Runner.assertActive (runner.js:497:19)'",
    "}",
  ].join("\n")

  const blocks = splitLogBlocks(sample)
  assert.equal(blocks.length, 5)

  const clusters = triageLogEntries([{ source: "gateway.log", content: sample }])
  assert.equal(clusters.length, 2)
  assert.equal(clusters[0].count, 2)
  assert.match(clusters[0].title, /CredentialSynchronizationError/)
  assert.equal(clusters[1].count, 1)
  assert.match(clusters[1].title, /pi-cached-compaction\/index\.ts/)
})

test("respects ignored fingerprint set", () => {
  const sample = "Error: boom\n    at foo (a.js:1:1)\n"
  const first = triageLogEntries([{ source: "app.log", content: sample }])
  const fp = first[0].fingerprint
  const second = triageLogEntries([{ source: "app.log", content: sample }], {
    ignored: new Set([fp]),
  })
  assert.equal(second[0].ignored, true)
})
