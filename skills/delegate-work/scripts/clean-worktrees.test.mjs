import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"

import { applyCleanup, inspectWorktrees } from "./clean-worktrees.mjs"

function git(args, cwd) {
  const ran = spawnSync("git", args, { cwd, encoding: "utf8", windowsHide: true })
  if (ran.status !== 0) {
    throw new Error(`git ${args.join(" ")} failed: ${ran.stderr || ran.stdout}`)
  }
  return ran.stdout.trim()
}

function setupRepo() {
  const root = mkdtempSync(join(tmpdir(), "clean-worktrees-test-"))
  const repo = join(root, "repo")
  git(["init", "-b", "main", repo], root)
  git(["config", "user.name", "Test"], repo)
  git(["config", "user.email", "test@example.com"], repo)
  writeFileSync(join(repo, "base.txt"), "v1\n")
  git(["add", "base.txt"], repo)
  git(["commit", "-m", "init"], repo)
  return { root, repo }
}

test("全仓巡检：只删已合入且干净的，保护未合并、脏目录、刚建空壳、detached 缓存和 squash 分支", () => {
  const { root, repo } = setupRepo()

  try {
    const oldDate = new Date(Date.now() - 3 * 60 * 60 * 1000)

    const mergedWt = join(root, "wt-merged")
    git(["worktree", "add", "-b", "task/merged", mergedWt, "main"], repo)
    writeFileSync(join(mergedWt, "a.txt"), "a\n")
    git(["add", "a.txt"], mergedWt)
    git(["commit", "-m", "add a"], mergedWt)
    git(["merge", "--no-ff", "task/merged", "-m", "merge a"], repo)
    utimesSync(mergedWt, oldDate, oldDate)

    git(["branch", "task/orphan-only", "main"], repo)

    const dirtyWt = join(root, "wt-dirty")
    git(["worktree", "add", "-b", "task/dirty", dirtyWt, "main"], repo)
    writeFileSync(join(dirtyWt, "untracked.txt"), "wip\n")

    const unmergedWt = join(root, "wt-unmerged")
    git(["worktree", "add", "-b", "task/unmerged", unmergedWt, "main"], repo)
    writeFileSync(join(unmergedWt, "u.txt"), "u\n")
    git(["add", "u.txt"], unmergedWt)
    git(["commit", "-m", "unmerged work"], unmergedWt)

    const freshEmptyWt = join(root, "wt-fresh-empty")
    git(["worktree", "add", "-b", "task/fresh-empty", freshEmptyWt, "main"], repo)

    const staleEmptyWt = join(root, "wt-stale-empty")
    git(["worktree", "add", "-b", "task/stale-empty", staleEmptyWt, "main"], repo)
    utimesSync(staleEmptyWt, oldDate, oldDate)

    const squashedWt = join(root, "wt-squashed")
    git(["worktree", "add", "-b", "task/squashed", squashedWt, "main"], repo)
    writeFileSync(join(squashedWt, "s.txt"), "s\n")
    git(["add", "s.txt"], squashedWt)
    git(["commit", "-m", "squash me"], squashedWt)
    git(["merge", "--squash", "task/squashed"], repo)
    git(["commit", "-m", "squashed s"], repo)

    const detachedWt = join(root, "wt-cache-detached")
    git(["worktree", "add", "--detach", detachedWt, "main"], repo)

    const report = inspectWorktrees({ cwd: repo, graceMinutes: 60 })
    const removableNames = report.removable.map((item) => item.branch).sort()
    assert.deepEqual(removableNames, ["task/merged", "task/orphan-only", "task/stale-empty"])

    assert.deepEqual(
      report.suspectedSquashed.map((item) => item.branch),
      ["task/squashed"],
    )

    const skippedMap = new Map(report.skipped.map((item) => [item.branch, item.reason]))
    assert.equal(skippedMap.get("task/dirty"), "dirty-worktree")
    assert.equal(skippedMap.get("task/fresh-empty"), "recent-worktree")

    const applied = applyCleanup(repo, report)
    assert.equal(applied.failed.length, 0)
    assert.equal(existsSync(mergedWt), false)
    assert.equal(existsSync(staleEmptyWt), false)
    assert.equal(existsSync(dirtyWt), true)
    assert.equal(existsSync(unmergedWt), true)
    assert.equal(existsSync(freshEmptyWt), true)
    assert.equal(existsSync(squashedWt), true)
    assert.equal(existsSync(detachedWt), true)

    const remainingBranches = git(["branch", "--format=%(refname:short)"], repo).split(/\r?\n/).sort()
    assert.deepEqual(remainingBranches, [
      "main",
      "task/dirty",
      "task/fresh-empty",
      "task/squashed",
      "task/unmerged",
    ])
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 5 })
  }
})

test("精准模式：只清理指定分支，即便刚创建也能清，未合并的仍拒绝", () => {
  const { root, repo } = setupRepo()

  try {
    const freshWt = join(root, "wt-just-merged")
    git(["worktree", "add", "-b", "task/just-merged", freshWt, "main"], repo)

    const unmergedWt = join(root, "wt-wip")
    git(["worktree", "add", "-b", "task/wip", unmergedWt, "main"], repo)
    writeFileSync(join(unmergedWt, "wip.txt"), "wip\n")
    git(["add", "wip.txt"], unmergedWt)
    git(["commit", "-m", "wip"], unmergedWt)

    const otherMergedWt = join(root, "wt-other")
    git(["worktree", "add", "-b", "task/other", otherMergedWt, "main"], repo)
    writeFileSync(join(otherMergedWt, "o.txt"), "o\n")
    git(["add", "o.txt"], otherMergedWt)
    git(["commit", "-m", "o"], otherMergedWt)
    git(["merge", "--no-ff", "task/other", "-m", "merge o"], repo)

    const report = inspectWorktrees({
      cwd: repo,
      branches: ["task/just-merged", "task/wip", "task/nonexistent"],
    })
    assert.deepEqual(
      report.removable.map((item) => item.branch),
      ["task/just-merged"],
    )
    assert.deepEqual(report.missing, ["task/nonexistent"])
    assert.equal(report.skipped.find((s) => s.branch === "task/wip")?.reason, "not-merged")

    const applied = applyCleanup(repo, report)
    assert.equal(applied.failed.length, 0)
    assert.equal(existsSync(freshWt), false)
    assert.equal(existsSync(otherMergedWt), true)
    assert.equal(existsSync(unmergedWt), true)
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 5 })
  }
})

test("边界保护：locked worktree、当前所在 worktree 不删；已手工删目录的失效 worktree 能 prune 并删分支", () => {
  const { root, repo } = setupRepo()

  try {
    const lockedWt = join(root, "wt-locked")
    git(["worktree", "add", "-b", "task/locked", lockedWt, "main"], repo)
    writeFileSync(join(lockedWt, "l.txt"), "l\n")
    git(["add", "l.txt"], lockedWt)
    git(["commit", "-m", "l"], lockedWt)
    git(["merge", "--no-ff", "task/locked", "-m", "merge l"], repo)
    git(["worktree", "lock", lockedWt], repo)

    const missingDirWt = join(root, "wt-missing-dir")
    git(["worktree", "add", "-b", "task/missing-dir", missingDirWt, "main"], repo)
    writeFileSync(join(missingDirWt, "m.txt"), "m\n")
    git(["add", "m.txt"], missingDirWt)
    git(["commit", "-m", "m"], missingDirWt)
    git(["merge", "--no-ff", "task/missing-dir", "-m", "merge m"], repo)
    rmSync(missingDirWt, { recursive: true, force: true })

    const currentWt = join(root, "wt-current")
    git(["worktree", "add", "-b", "task/current", currentWt, "main"], repo)
    writeFileSync(join(currentWt, "c.txt"), "c\n")
    git(["add", "c.txt"], currentWt)
    git(["commit", "-m", "c"], currentWt)
    git(["merge", "--no-ff", "task/current", "-m", "merge c"], repo)

    const reportFromCurrent = inspectWorktrees({ cwd: currentWt, base: "main", graceMinutes: 60 })
    assert.deepEqual(
      reportFromCurrent.removable.map((item) => item.branch),
      ["task/missing-dir"],
    )
    const skippedMap = new Map(reportFromCurrent.skipped.map((item) => [item.branch, item.reason]))
    assert.equal(skippedMap.get("task/locked"), "locked")
    assert.equal(skippedMap.get("task/current"), "current-worktree")

    const applied = applyCleanup(currentWt, reportFromCurrent)
    assert.equal(applied.failed.length, 0)
    assert.equal(existsSync(lockedWt), true)
    assert.equal(existsSync(currentWt), true)

    const remainingBranches = git(["branch", "--format=%(refname:short)"], repo).split(/\r?\n/).sort()
    assert.deepEqual(remainingBranches, ["main", "task/current", "task/locked"])
  } finally {
    rmSync(root, { recursive: true, force: true, maxRetries: 5 })
  }
})
