import { existsSync, realpathSync, statSync } from "node:fs"
import { resolve } from "node:path"
import { spawnSync } from "node:child_process"
import { pathToFileURL } from "node:url"

const DEFAULT_GRACE_MINUTES = 60

function normalizePath(targetPath) {
  let resolved = resolve(targetPath)
  if (existsSync(resolved)) {
    try {
      resolved = realpathSync.native(resolved)
    } catch {
      resolved = realpathSync(resolved)
    }
  }
  const slash = resolved.replaceAll("\\", "/").replace(/\/+$/, "")
  return process.platform === "win32" ? slash.toLowerCase() : slash
}

function isSameOrChildPath(candidate, parent) {
  return candidate === parent || candidate.startsWith(`${parent}/`)
}

function git(args, cwd) {
  const ran = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    windowsHide: true,
  })
  return {
    ok: ran.status === 0,
    code: ran.status ?? 1,
    stdout: ran.stdout ?? "",
    stderr: ran.stderr ?? "",
  }
}

function parseArgs(argv) {
  let apply = false
  let json = false
  let base = ""
  let cwd = process.cwd()
  let graceMinutes = DEFAULT_GRACE_MINUTES
  const branches = []

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === "--apply") {
      apply = true
    } else if (arg === "--dry-run") {
      apply = false
    } else if (arg === "--json") {
      json = true
    } else if (arg === "--base") {
      base = argv[i + 1] ?? ""
      if (!base) throw new Error("--base 需要指定分支名")
      i += 1
    } else if (arg === "--cwd") {
      cwd = argv[i + 1] ?? ""
      if (!cwd) throw new Error("--cwd 需要指定目录")
      i += 1
    } else if (arg === "--grace-minutes") {
      const raw = Number(argv[i + 1])
      if (!Number.isFinite(raw) || raw < 0) throw new Error("--grace-minutes 需要非负数字")
      graceMinutes = raw
      i += 1
    } else if (arg === "-h" || arg === "--help") {
      return { help: true }
    } else if (arg.startsWith("-")) {
      throw new Error(`未知参数: ${arg}`)
    } else {
      branches.push(arg)
    }
  }

  return { help: false, apply, json, base, cwd: resolve(cwd), graceMinutes, branches }
}

function resolveBaseBranch(cwd, explicitBase) {
  if (explicitBase) {
    const check = git(["rev-parse", "--verify", "--quiet", `refs/heads/${explicitBase}`], cwd)
    if (!check.ok) throw new Error(`找不到本地目标分支: ${explicitBase}`)
    return explicitBase
  }

  const current = git(["symbolic-ref", "--quiet", "--short", "HEAD"], cwd)
  if (current.ok && current.stdout.trim()) return current.stdout.trim()

  const originHead = git(["symbolic-ref", "--quiet", "--short", "refs/remotes/origin/HEAD"], cwd)
  if (originHead.ok && originHead.stdout.trim()) {
    const inferred = originHead.stdout.trim().replace(/^origin\//, "")
    if (git(["rev-parse", "--verify", "--quiet", `refs/heads/${inferred}`], cwd).ok) return inferred
  }

  for (const fallback of ["main", "master"]) {
    if (git(["rev-parse", "--verify", "--quiet", `refs/heads/${fallback}`], cwd).ok) return fallback
  }

  throw new Error("无法自动识别目标分支，请传 --base <分支名>")
}

function parseWorktrees(cwd) {
  const ran = git(["worktree", "list", "--porcelain"], cwd)
  if (!ran.ok) throw new Error(ran.stderr.trim() || "git worktree list 失败")

  const entries = []
  let current = null

  for (const rawLine of ran.stdout.split(/\r?\n/)) {
    const line = rawLine.trimEnd()
    if (!line) {
      if (current) entries.push(current)
      current = null
      continue
    }
    if (line.startsWith("worktree ")) {
      if (current) entries.push(current)
      const wtPath = line.slice("worktree ".length)
      current = {
        path: wtPath,
        normPath: normalizePath(wtPath),
        head: "",
        branch: null,
        detached: false,
        locked: false,
        prunable: false,
        isMain: entries.length === 0,
      }
      continue
    }
    if (!current) continue
    if (line.startsWith("HEAD ")) current.head = line.slice("HEAD ".length).trim()
    else if (line.startsWith("branch refs/heads/"))
      current.branch = line.slice("branch refs/heads/".length).trim()
    else if (line === "detached") current.detached = true
    else if (line === "locked" || line.startsWith("locked ")) current.locked = true
    else if (line === "prunable" || line.startsWith("prunable ")) current.prunable = true
  }

  if (current) entries.push(current)
  return entries
}

function listLocalBranches(cwd) {
  const ran = git(["for-each-ref", "--format=%(refname:short)\t%(objectname)", "refs/heads"], cwd)
  if (!ran.ok) throw new Error(ran.stderr.trim() || "读取本地分支失败")

  return ran.stdout
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const [name, sha] = line.split("\t")
      return { name, sha }
    })
}

function isWorktreeClean(wtPath) {
  const ran = git(["status", "--porcelain", "--untracked-files=normal"], wtPath)
  return ran.ok && ran.stdout.trim() === ""
}

function isRecentPath(wtPath, graceMinutes, nowMs) {
  if (graceMinutes <= 0 || !existsSync(wtPath)) return false
  try {
    const st = statSync(wtPath)
    return nowMs - st.mtimeMs < graceMinutes * 60 * 1000
  } catch {
    return true
  }
}

function isSuspectedSquashed(cwd, baseBranch, baseTree, branchName) {
  const merged = git(["merge-tree", "--write-tree", "--quiet", baseBranch, branchName], cwd)
  if (merged.ok) {
    const resultTree = merged.stdout.trim().split(/\r?\n/)[0] ?? ""
    if (resultTree && resultTree === baseTree) return true
  }

  const cherry = git(["cherry", baseBranch, branchName], cwd)
  if (!cherry.ok) return false
  const lines = cherry.stdout.split(/\r?\n/).filter(Boolean)
  return lines.length > 0 && lines.every((line) => line.startsWith("- "))
}

export function inspectWorktrees(options) {
  const cwd = resolve(options.cwd ?? process.cwd())
  const nowMs = options.nowMs ?? Date.now()
  const graceMinutes = options.graceMinutes ?? DEFAULT_GRACE_MINUTES
  const explicitBranches = options.branches ?? []
  const explicitSet = explicitBranches.length > 0 ? new Set(explicitBranches) : null

  const rootCheck = git(["rev-parse", "--show-toplevel"], cwd)
  if (!rootCheck.ok) throw new Error(`当前目录不是 Git 仓库: ${cwd}`)

  const baseBranch = resolveBaseBranch(cwd, options.base ?? "")
  const baseTree = git(["rev-parse", `refs/heads/${baseBranch}^{tree}`], cwd).stdout.trim()
  const normCwd = normalizePath(cwd)

  const worktrees = parseWorktrees(cwd)
  const branches = listLocalBranches(cwd)
  const branchMap = new Map(branches.map((item) => [item.name, item]))
  const wtByBranch = new Map()

  for (const wt of worktrees) {
    if (wt.branch) wtByBranch.set(wt.branch, wt)
  }

  const removable = []
  const skipped = []
  const suspectedSquashed = []
  const missing = []
  const prunableDetached = worktrees
    .filter((wt) => !wt.branch && wt.prunable)
    .map((wt) => wt.path)

  const targetNames = explicitSet ? [...explicitSet] : branches.map((b) => b.name)

  for (const name of targetNames) {
    const info = branchMap.get(name)
    if (!info) {
      missing.push(name)
      continue
    }

    if (name === baseBranch) {
      if (explicitSet) skipped.push({ branch: name, reason: "target-branch" })
      continue
    }

    const wt = wtByBranch.get(name) ?? null
    const wtExists = wt ? existsSync(wt.path) : false

    if (wt?.isMain) {
      skipped.push({ branch: name, worktree: wt.path, reason: "main-worktree" })
      continue
    }
    if (wt && isSameOrChildPath(normCwd, wt.normPath)) {
      skipped.push({ branch: name, worktree: wt.path, reason: "current-worktree" })
      continue
    }
    if (wt?.locked) {
      skipped.push({ branch: name, worktree: wt.path, reason: "locked" })
      continue
    }
    if (wt && wtExists && !isWorktreeClean(wt.path)) {
      skipped.push({ branch: name, worktree: wt.path, reason: "dirty-worktree" })
      continue
    }

    const isMerged = git(["merge-base", "--is-ancestor", `refs/heads/${name}`, `refs/heads/${baseBranch}`], cwd).ok

    if (isMerged) {
      if (!explicitSet && wt && wtExists && isRecentPath(wt.path, graceMinutes, nowMs)) {
        skipped.push({ branch: name, worktree: wt.path, reason: "recent-worktree" })
        continue
      }

      removable.push({
        branch: name,
        sha: info.sha.slice(0, 8),
        worktree: wt ? wt.path : null,
        worktreeExists: wtExists,
        worktreePrunable: Boolean(wt && (wt.prunable || !wtExists)),
      })
      continue
    }

    if (isSuspectedSquashed(cwd, baseBranch, baseTree, name)) {
      suspectedSquashed.push({
        branch: name,
        sha: info.sha.slice(0, 8),
        worktree: wt ? wt.path : null,
      })
    } else if (explicitSet) {
      skipped.push({ branch: name, worktree: wt ? wt.path : null, reason: "not-merged" })
    }
  }

  return {
    baseBranch,
    mode: explicitSet ? "targeted" : "scan",
    removable,
    suspectedSquashed,
    skipped,
    missing,
    prunableDetached,
  }
}

export function applyCleanup(cwd, report) {
  const removed = []
  const failed = []

  const needsPrune =
    report.removable.some((item) => item.worktreePrunable) || report.prunableDetached.length > 0
  if (needsPrune) git(["worktree", "prune"], cwd)

  for (const item of report.removable) {
    if (item.worktree && item.worktreeExists) {
      const rmWt = git(["worktree", "remove", item.worktree], cwd)
      if (!rmWt.ok) {
        failed.push({
          branch: item.branch,
          worktree: item.worktree,
          step: "worktree-remove",
          error: rmWt.stderr.trim() || rmWt.stdout.trim(),
        })
        continue
      }
    }

    const rmBranch = git(["branch", "-d", item.branch], cwd)
    if (!rmBranch.ok) {
      failed.push({
        branch: item.branch,
        worktree: item.worktree,
        step: "branch-delete",
        error: rmBranch.stderr.trim() || rmBranch.stdout.trim(),
      })
      continue
    }

    removed.push(item)
  }

  return { removed, failed }
}

function formatText(report, applied, result) {
  const lines = []
  const modeLabel = applied ? "已清理" : "预览（加 --apply 执行）"
  lines.push(`目标分支：${report.baseBranch} | 模式：${modeLabel}`)

  if (applied) {
    if (result.removed.length === 0 && result.failed.length === 0) {
      lines.push("无可清理的已合入分支或 worktree。")
    }
    for (const item of result.removed) {
      const wt = item.worktree ? ` + worktree(${item.worktree})` : ""
      lines.push(`  ✓ 删除 ${item.branch} (${item.sha})${wt}`)
    }
    for (const item of result.failed) {
      lines.push(`  ✗ 失败 ${item.branch} [${item.step}]: ${item.error}`)
    }
  } else {
    if (report.removable.length === 0) {
      lines.push("无可清理的已合入分支或 worktree。")
    } else {
      lines.push(`可安全清理（${report.removable.length}）：`)
      for (const item of report.removable) {
        const wt = item.worktree
          ? item.worktreeExists
            ? ` + worktree(${item.worktree})`
            : ` + 失效 worktree(${item.worktree})`
          : ""
        lines.push(`  - ${item.branch} (${item.sha})${wt}`)
      }
    }
  }

  if (report.suspectedSquashed.length > 0) {
    lines.push(`疑似已 squash/cherry-pick 合入（未自动删，请人工核对）：`)
    for (const item of report.suspectedSquashed) {
      const wt = item.worktree ? ` | worktree(${item.worktree})` : ""
      lines.push(`  ? ${item.branch} (${item.sha})${wt}`)
    }
  }

  if (report.skipped.length > 0) {
    lines.push(`已跳过（${report.skipped.length}）：`)
    for (const item of report.skipped) {
      const wt = item.worktree ? ` | ${item.worktree}` : ""
      lines.push(`  · ${item.branch} [${item.reason}]${wt}`)
    }
  }

  if (report.missing.length > 0) {
    lines.push(`未找到指定分支：${report.missing.join(", ")}`)
  }

  return lines.join("\n")
}

function main() {
  const parsed = parseArgs(process.argv.slice(2))
  if (parsed.help) {
    console.log(
      "用法: node clean-worktrees.mjs [--apply] [--base <分支>] [--cwd <目录>] [--grace-minutes <分钟>] [--json] [branch...]",
    )
    return
  }

  const report = inspectWorktrees(parsed)
  const result = parsed.apply ? applyCleanup(parsed.cwd, report) : null

  if (parsed.json) {
    console.log(JSON.stringify({ report, result }, null, 2))
  } else {
    console.log(formatText(report, parsed.apply, result))
  }

  if (result && result.failed.length > 0) process.exitCode = 1
  if (parsed.branches.length > 0 && report.missing.length > 0) process.exitCode = 1
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    main()
  } catch (error) {
    console.error(`clean-worktrees: ${error.message}`)
    process.exitCode = 1
  }
}
