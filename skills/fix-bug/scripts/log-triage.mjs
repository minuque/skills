import { createHash } from "node:crypto"
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { basename, dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const DEFAULT_LOG_DIR = join(homedir(), ".piggy", "logs")
const DEFAULT_IGNORE_FILE = join(homedir(), ".agents", ".log-triage-ignore.json")
const ERROR_START =
  /(error\b|exception\b|panic:|fatal\b|unhandled|failed:|traceback|err_|econn|typeerror|referenceerror|syntaxerror)/i
const STACK_LINE =
  /^(\s+(at\s+|\[cause\]|File\s+"|goroutine\s+\d|caused by:|'|\w+:\s)|}\s*$|\)\s*$|\t)/i

export function splitLogBlocks(raw) {
  const lines = String(raw ?? "").replaceAll("\r\n", "\n").split("\n")
  const blocks = []
  let current = null

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]
    const lineNo = i + 1
    if (!line.trim()) {
      if (current) {
        blocks.push(current)
        current = null
      }
      continue
    }

    const isContinuation = current && (STACK_LINE.test(line) || /^\s+/.test(line))
    if (isContinuation) {
      current.lines.push(line)
      current.endLine = lineNo
      if (/^}\s*$/.test(line)) {
        blocks.push(current)
        current = null
      }
      continue
    }

    if (current) blocks.push(current)
    current = { startLine: lineNo, endLine: lineNo, lines: [line] }
  }
  if (current) blocks.push(current)
  return blocks
}

export function isErrorBlock(block) {
  const text = block.lines.join("\n")
  return ERROR_START.test(text)
}

function normalizeForHash(text) {
  return text
    .replace(/\b\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?\b/g, "<ts>")
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "<uuid>")
    .replace(/:\d+:\d+/g, ":<loc>")
    .replace(/\b\d{4,}\b/g, "<num>")
    .replace(/\s+/g, " ")
    .trim()
}

export function summarizeBlock(block) {
  const head = block.lines[0].trim()
  const extMatch = block.lines.find((line) => /^\s*extensionPath:/i.test(line))
  const errMatch = block.lines.find((line) => /^\s*error:/i.test(line))
  const frameMatch = block.lines.find((line) => /\bat\s+/.test(line))

  let title = head
  if (/^extension error:/i.test(head) && errMatch) {
    const ext = extMatch
      ? extMatch
          .replace(/^.*extensionPath:\s*['"]?|['"],?$/g, "")
          .split(/[\\/]+/)
          .filter(Boolean)
          .slice(-2)
          .join("/")
      : ""
    const err = errMatch.replace(/^\s*error:\s*['"]?|['"],?$/g, "").split(".")[0]
    title = ext ? `${ext}: ${err}` : err
  }
  if (title.length > 140) title = `${title.slice(0, 139)}…`

  const hashBasis = [
    normalizeForHash(title),
    normalizeForHash(frameMatch ?? block.lines[1] ?? ""),
  ].join("|")
  const fingerprint = createHash("sha1").update(hashBasis).digest("hex").slice(0, 8)
  const sample = block.lines.slice(0, 8).join("\n")

  return { fingerprint, title, sample }
}

export function triageLogEntries(entries, { ignored = new Set() } = {}) {
  const groups = new Map()
  for (const { source, content } of entries) {
    for (const block of splitLogBlocks(content)) {
      if (!isErrorBlock(block)) continue
      const { fingerprint, title, sample } = summarizeBlock(block)
      const existing = groups.get(fingerprint)
      const loc = `${source}:L${block.startLine}`
      if (existing) {
        existing.count += 1
        existing.lastLoc = loc
        existing.sample = sample
      } else {
        groups.set(fingerprint, {
          fingerprint,
          title,
          count: 1,
          firstLoc: loc,
          lastLoc: loc,
          sample,
          ignored: ignored.has(fingerprint),
        })
      }
    }
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.fingerprint.localeCompare(b.fingerprint))
}

export function collectLogFiles(targets) {
  const files = []
  for (const rawTarget of targets) {
    const target = resolve(rawTarget)
    if (!existsSync(target)) continue
    const stat = statSync(target)
    if (stat.isFile()) {
      files.push(target)
    } else if (stat.isDirectory()) {
      for (const name of readdirSync(target).sort()) {
        const full = join(target, name)
        if (!statSync(full).isFile()) continue
        if (/\.log(\.\d+)?$|\.txt$/i.test(name)) files.push(full)
      }
    }
  }
  return files
}

function loadIgnored(filePath) {
  if (!existsSync(filePath)) return new Set()
  try {
    const parsed = JSON.parse(readFileSync(filePath, "utf8"))
    return new Set(Array.isArray(parsed) ? parsed.map(String) : [])
  } catch {
    return new Set()
  }
}

function saveIgnored(filePath, set) {
  mkdirSync(dirname(filePath), { recursive: true })
  writeFileSync(filePath, `${JSON.stringify([...set].sort(), null, 2)}\n`)
}

export function parseArgs(argv) {
  const opts = {
    targets: [],
    top: 10,
    json: false,
    all: false,
    ignore: [],
    unignore: [],
    ignoreFile: DEFAULT_IGNORE_FILE,
    help: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === "--json") opts.json = true
    else if (arg === "--all") opts.all = true
    else if (arg === "--help" || arg === "-h") opts.help = true
    else if (arg === "--top" || arg === "-n") opts.top = Math.max(1, Number(argv[++i] ?? 10) || 10)
    else if (arg === "--ignore") opts.ignore.push(argv[++i] ?? "")
    else if (arg === "--unignore") opts.unignore.push(argv[++i] ?? "")
    else if (arg === "--ignore-file") opts.ignoreFile = argv[++i] ?? DEFAULT_IGNORE_FILE
    else opts.targets.push(arg)
  }
  return opts
}

function formatMarkdown(clusters, { totalFiles, ignoredCount }) {
  if (clusters.length === 0) {
    return ignoredCount > 0
      ? `扫描 ${totalFiles} 个日志文件，无新的未忽略异常（已忽略 ${ignoredCount} 类，传 --all 查看）。`
      : `扫描 ${totalFiles} 个日志文件，未发现异常报错。`
  }
  const lines = [`扫描 ${totalFiles} 个日志文件，聚类出 ${clusters.length} 类异常：` + (ignoredCount ? `（另忽略 ${ignoredCount} 类）` : "")]
  for (const item of clusters) {
    const tag = item.ignored ? " [已忽略]" : ""
    lines.push(`\n### [${item.fingerprint}] ×${item.count}${tag} — ${item.title}`)
    lines.push(`位置：${item.lastLoc}`)
    lines.push("```text")
    lines.push(item.sample)
    lines.push("```")
  }
  return lines.join("\n")
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (opts.help) {
    console.log("用法：node log-triage.mjs [日志文件或目录...] [--top N] [--json] [--all] [--ignore <指纹>] [--unignore <指纹>]")
    return
  }

  const ignored = loadIgnored(opts.ignoreFile)
  let updatedIgnore = false
  for (const fp of opts.ignore.filter(Boolean)) {
    ignored.add(fp)
    updatedIgnore = true
  }
  for (const fp of opts.unignore.filter(Boolean)) {
    ignored.delete(fp)
    updatedIgnore = true
  }
  if (updatedIgnore) {
    saveIgnored(opts.ignoreFile, ignored)
    if (opts.targets.length === 0 && !opts.json && !opts.all) {
      console.log(`已更新忽略列表（共 ${ignored.size} 个指纹）`)
      return
    }
  }

  const targets = opts.targets.length > 0 ? opts.targets : [DEFAULT_LOG_DIR]
  const files = collectLogFiles(targets)
  if (files.length === 0) {
    console.log(`未找到可扫描的日志文件：${targets.join("、")}`)
    return
  }

  const entries = files.map((file) => ({
    source: basename(file),
    content: readFileSync(file, "utf8"),
  }))
  const allClusters = triageLogEntries(entries, { ignored })
  const ignoredCount = allClusters.filter((item) => item.ignored).length
  const visible = (opts.all ? allClusters : allClusters.filter((item) => !item.ignored)).slice(0, opts.top)

  if (opts.json) {
    console.log(JSON.stringify({ files, ignoredCount, clusters: visible }, null, 2))
    return
  }
  console.log(formatMarkdown(visible, { totalFiles: files.length, ignoredCount }))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
