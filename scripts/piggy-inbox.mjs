import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const VALID_TYPES = new Set(["报错", "体验", "想法", "巡检"])
const TYPE_ALIASES = {
  bug: "报错",
  err: "报错",
  error: "报错",
  crash: "报错",
  ux: "体验",
  ui: "体验",
  perf: "体验",
  idea: "想法",
  feat: "想法",
  todo: "想法",
  check: "巡检",
  routine: "巡检",
}
const ERROR_SIGNAL = /(error|exception|stack:|fatal|unhandled|panic|fail|timeout|rejected|err_|econn)/i
const BUG_HINT = /(报错|崩溃|闪退|卡死|异常|失败|打不开|无响应|白屏|黑屏|bug|error|crash|fail|panic|stale|404|500)/i
const IDEA_HINT = /(想法|建议|希望|想要|优化|以后|可以加|顺手|需求|重构|idea|todo)/i

export const DEFAULT_DOC = "Piggy 收件箱"
export const DEFAULT_LOG_FILE = join(homedir(), ".piggy", "logs", "gateway.log")

export function normalizeType(raw) {
  const value = String(raw ?? "").trim()
  if (!value) return ""
  if (VALID_TYPES.has(value)) return value
  return TYPE_ALIASES[value.toLowerCase()] ?? ""
}

export function inferType(title, hasErrorLog = false) {
  const text = String(title ?? "")
  if (BUG_HINT.test(text)) return "报错"
  if (IDEA_HINT.test(text)) return "想法"
  if (hasErrorLog) return "报错"
  return "体验"
}

export function formatTimestamp(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function extractLogExcerpt(raw, { mode = "auto", tailLines = 80, maxLines = 15, maxChars = 1200 } = {}) {
  if (mode === "none" || !raw) return { excerpt: "", hasError: false }
  const lines = raw.replaceAll("\r\n", "\n").split("\n")
  while (lines.length > 0 && lines[lines.length - 1].trim() === "") lines.pop()
  if (lines.length === 0) return { excerpt: "", hasError: false }

  const windowLines = lines.slice(-tailLines)
  let signalIndex = -1
  for (let i = windowLines.length - 1; i >= 0; i -= 1) {
    if (ERROR_SIGNAL.test(windowLines[i])) {
      signalIndex = i
      break
    }
  }

  let picked = []
  if (signalIndex >= 0) {
    const start = Math.max(0, signalIndex - 2)
    picked = windowLines.slice(start, Math.min(windowLines.length, start + maxLines))
  } else if (mode === "always") {
    picked = windowLines.slice(-Math.min(maxLines, 25))
  } else {
    return { excerpt: "", hasError: false }
  }

  let text = picked.join("\n").trim()
  if (text.length > maxChars) {
    text = `${text.slice(0, maxChars - 1)}…`
  }
  return { excerpt: text, hasError: signalIndex >= 0 }
}

export function readGitHead(cwd = process.cwd()) {
  try {
    const sha = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim()
    const branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim()
    return sha ? `${branch}@${sha}` : ""
  } catch {
    return ""
  }
}

export function parseArgs(argv) {
  const options = {
    type: "",
    source: "cli",
    logs: "auto",
    logFile: DEFAULT_LOG_FILE,
    doc: DEFAULT_DOC,
    context: "",
    list: false,
    dryRun: false,
    help: false,
    title: "",
  }
  const rest = []
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === "--list" || arg === "-l") {
      options.list = true
    } else if (arg === "--dry-run") {
      options.dryRun = true
    } else if (arg === "--help" || arg === "-h") {
      options.help = true
    } else if (arg === "--type" || arg === "-t") {
      options.type = argv[++i] ?? ""
    } else if (arg === "--source" || arg === "-s") {
      options.source = argv[++i] ?? "cli"
    } else if (arg === "--logs") {
      options.logs = argv[++i] ?? "auto"
    } else if (arg === "--no-logs") {
      options.logs = "none"
    } else if (arg === "--log-file") {
      options.logFile = argv[++i] ?? DEFAULT_LOG_FILE
    } else if (arg === "--doc") {
      options.doc = argv[++i] ?? DEFAULT_DOC
    } else if (arg === "--context" || arg === "-c") {
      options.context = argv[++i] ?? ""
    } else {
      rest.push(arg)
    }
  }
  if (!options.type && rest.length > 1) {
    const leading = normalizeType(rest[0])
    if (leading) {
      options.type = leading
      rest.shift()
    }
  }
  options.title = rest.join(" ").trim()
  return options
}

export function buildInboxRow(options, { now = new Date(), logText = "", gitRef = "" } = {}) {
  const title = String(options.title ?? "").trim()
  if (!title) throw new Error("请提供一句问题描述或想法")

  const { excerpt, hasError } = extractLogExcerpt(logText, { mode: options.logs ?? "auto" })
  const explicitType = normalizeType(options.type)
  if (options.type && !explicitType) {
    throw new Error(`不支持的类型：${options.type}（可选：报错、体验、想法、巡检）`)
  }
  const type = explicitType || inferType(title, hasError)

  const parts = []
  if (gitRef) parts.push(`ref: ${gitRef}`)
  if (options.context?.trim()) parts.push(options.context.trim())
  if (excerpt) parts.push(`gateway.log:\n${excerpt}`)

  return {
    标题: title,
    类型: type,
    状态: "待看",
    现场: parts.join("\n\n"),
    来源: options.source || "cli",
    时间: formatTimestamp(now),
  }
}

export function appendToQuiet(row, { doc = DEFAULT_DOC, exec = execFileSync } = {}) {
  return exec("quiet", ["table", "add", doc, "--rows", "-"], {
    input: JSON.stringify([row]),
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  }).trim()
}

export function listPending({ doc = DEFAULT_DOC, exec = execFileSync } = {}) {
  return exec("quiet", ["table", doc, "--where", "状态 = 待看", "--sort", "时间:desc", "--as", "md"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim()
}

function usage() {
  return [
    "用法：",
    "  node piggy-inbox.mjs [bug|ux|idea|check] <一句话描述> [--logs auto|always|none] [--context <补充>]",
    "  node piggy-inbox.mjs --list",
  ].join("\n")
}

function main() {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) {
    console.log(usage())
    return
  }
  if (options.list) {
    console.log(listPending({ doc: options.doc }))
    return
  }
  if (!options.title) {
    console.error(usage())
    process.exit(2)
  }
  const logText =
    options.logs !== "none" && options.logFile && existsSync(options.logFile)
      ? readFileSync(options.logFile, "utf8")
      : ""
  const gitRef = readGitHead(process.cwd())
  const row = buildInboxRow(options, { logText, gitRef })
  if (options.dryRun) {
    console.log(JSON.stringify(row, null, 2))
    return
  }
  const result = appendToQuiet(row, { doc: options.doc })
  console.log(`已入库 [${row.类型}] ${row.标题}${result ? `\n${result}` : ""}`)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
