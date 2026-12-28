import { createHash } from "node:crypto"
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const CSS = `
:root{color-scheme:light;--show-frame:#f5f5f5;--show-panel:#ffffff;--show-canvas:#fafafa;--show-card:#ffffff;--show-line:#e5e5e5;--show-dot:#e0e0e0;--show-text:#0a0a0a;--show-muted:#666666;--show-track:#f0f0f0;--show-hover:#ebebeb;--show-active:#ffffff;--show-field:#ffffff;--show-field-line:#e5e5e5;--show-field-hover:#d4d4d4;--show-accent:#4a61b8;--show-accent-hover:#4357a6;--show-ring:#4a61b859;--show-ok:#007a55;--show-warn:#bb4d00;--show-bad:#c10007;--show-lift:0 1px 2px #0000001f}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){color-scheme:dark;--show-frame:#080808;--show-panel:#0f0f0f;--show-canvas:#141414;--show-card:#1a1b1f;--show-line:#2a2a2a;--show-dot:#262626;--show-text:#fafafa;--show-muted:#a1a1a1;--show-track:#1c1c1c;--show-hover:#1c1c1c;--show-active:#2a2a2a;--show-field:#ffffff0d;--show-field-line:#ffffff24;--show-field-hover:#ffffff38;--show-accent:#566fc9;--show-accent-hover:#4d64b5;--show-ring:#566fc966;--show-ok:#00d492;--show-warn:#ffb900;--show-bad:#ff6467;--show-lift:none}}
:root[data-theme=dark]{color-scheme:dark;--show-frame:#080808;--show-panel:#0f0f0f;--show-canvas:#141414;--show-card:#1a1b1f;--show-line:#2a2a2a;--show-dot:#262626;--show-text:#fafafa;--show-muted:#a1a1a1;--show-track:#1c1c1c;--show-hover:#1c1c1c;--show-active:#2a2a2a;--show-field:#ffffff0d;--show-field-line:#ffffff24;--show-field-hover:#ffffff38;--show-accent:#566fc9;--show-accent-hover:#4d64b5;--show-ring:#566fc966;--show-ok:#00d492;--show-warn:#ffb900;--show-bad:#ff6467;--show-lift:none}
*{box-sizing:border-box}
[hidden]{display:none!important}
html,body{height:100%;margin:0}
body{display:grid;grid-template-columns:272px minmax(0,1fr);background:var(--show-frame);color:var(--show-text);font:14px/1.6 'LXGW WenKai','LXGW WenKai Screen','霞鹜文楷',system-ui,-apple-system,sans-serif}
body[data-single=true]{grid-template-columns:minmax(0,1fr)}
body[data-single=true] aside{display:none}
body[data-single=true] main{margin:8px}
button,input{font:inherit;color:inherit}
button{cursor:pointer;border:0;background:none;transition:background-color .15s,border-color .15s,color .15s}
button:disabled{cursor:default;opacity:.45}
:focus-visible{outline:3px solid var(--show-ring);outline-offset:0}
code,pre,.mono{font:13px/1.55 'JetBrains Mono',ui-monospace,Consolas,monospace}
aside{display:flex;flex-direction:column;min-height:0}
.head{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding:18px 16px 10px}
.head h1{margin:0;font-size:15px;line-height:1.4;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
#progress{color:var(--show-muted);flex:none}
#search,#note{height:32px;padding:0 12px;border:1px solid var(--show-field-line);border-radius:8px;background:var(--show-field);transition:border-color .15s}
#search:hover,#note:hover{border-color:var(--show-field-hover)}
#search:focus,#note:focus{border-color:var(--show-accent);outline:3px solid var(--show-ring)}
::placeholder{color:var(--show-muted);opacity:1}
#search{margin:0 8px 8px}
#list{display:flex;flex:1;flex-direction:column;gap:2px;min-height:0;overflow:auto;padding:2px 8px 12px}
.section-label{padding:10px 10px 4px;font-size:12px;color:var(--show-muted);letter-spacing:.03em}
.item{display:grid;flex:none;grid-template-columns:8px minmax(0,1fr) auto;gap:0 10px;width:100%;padding:8px 10px;border-radius:8px;text-align:left;align-items:start}
.item:hover{background:var(--show-hover)}
.item[aria-current=true]{background:var(--show-active);box-shadow:var(--show-lift)}
.item .label{line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.item .meta{grid-column:2/-1;color:var(--show-muted);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.item .badge{color:var(--show-muted);font-size:12px}
.dot{width:8px;height:8px;margin-top:7px;border:1.5px solid var(--show-muted);border-radius:50%}
.item[data-state=pick] .dot{border-color:var(--show-ok);background:var(--show-ok)}
.item[data-state=maybe] .dot{border-color:var(--show-warn);background:var(--show-warn)}
.item[data-state=drop] .dot{border-color:var(--show-bad);background:var(--show-bad)}
.item[data-state=noted] .dot{border-color:var(--show-accent);background:var(--show-accent)}
.foot{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 10px 12px 16px}
main{display:grid;grid-template-rows:auto minmax(0,1fr) auto;min-width:0;min-height:0;margin:8px 8px 8px 0;overflow:hidden;border:1px solid var(--show-line);border-radius:12px;background:var(--show-panel)}
.bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:10px 16px}
.top{border-bottom:1px solid var(--show-line)}
.bottom{border-top:1px solid var(--show-line)}
.name{flex:1 1 200px;min-width:0}
.name>*{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#title{font-weight:600;font-size:15px}
#subtitle{color:var(--show-muted);font-size:13px}
.seg{display:inline-flex;align-items:center;min-height:32px;padding:3px;border-radius:8px;background:var(--show-track);gap:2px}
.seg button{height:26px;padding:0 10px;border-radius:6px;color:var(--show-muted);white-space:nowrap}
.seg button:hover:not(:disabled){color:var(--show-text)}
.seg button[aria-pressed=true]{background:var(--show-active);color:var(--show-text);box-shadow:var(--show-lift)}
.act{height:32px;padding:0 12px;border:1px solid var(--show-field-line);border-radius:8px;background:var(--show-field);white-space:nowrap}
.act:hover:not(:disabled){background:var(--show-track)}
.act.primary{border-color:transparent;background:var(--show-accent);color:#fff}
.act.primary:hover:not(:disabled){background:var(--show-accent-hover)}
.act[aria-pressed=true]{border-color:currentColor}
.act[data-mark=pick][aria-pressed=true]{color:var(--show-ok)}
.act[data-mark=maybe][aria-pressed=true]{color:var(--show-warn)}
.act[data-mark=drop][aria-pressed=true]{color:var(--show-bad)}
#canvas{display:flex;flex-direction:column;overflow:auto;padding:24px;background:radial-gradient(var(--show-dot) 1px,transparent 1px) 0 0/16px 16px var(--show-canvas)}
#stage{width:100%;max-width:1440px;margin:auto}
.cards{display:grid;gap:16px}
.cards[data-layout=side]{grid-template-columns:repeat(auto-fit,minmax(min(420px,100%),1fr))}
.card{display:flex;flex-direction:column;min-width:0;border:1px solid var(--show-line);border-radius:12px;background:var(--show-card);overflow:hidden}
.card[data-mark=pick]{border-color:var(--show-ok)}
.card[data-mark=maybe]{border-color:var(--show-warn)}
.card[data-mark=drop]{opacity:.72}
.card-head{display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid var(--show-line);background:var(--show-panel)}
.card-head .card-meta{flex:1;min-width:0}
.card-head .card-title{display:flex;align-items:center;gap:8px;font-weight:600;font-size:14px}
.ba-tag{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:6px;font-size:12px;font-weight:500;border:1px solid var(--show-line);background:var(--show-canvas);color:var(--show-muted)}
.ba-tag.after{border-color:transparent;background:var(--show-accent);color:#fff}
.card-head .card-summary{color:var(--show-muted);font-size:13px}
.cards[data-layout=tabs] .pill-pick{display:none}
.card-body{padding:18px;min-width:0;overflow:auto}
.pill-pick{height:28px;padding:0 10px;border:1px solid var(--show-field-line);border-radius:7px;font-size:13px;white-space:nowrap}
.pill-pick[aria-pressed=true]{border-color:var(--show-ok);color:var(--show-ok)}
#controls{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
#note{flex:1 1 220px;max-width:520px;min-width:0}
.sync-bar{display:inline-flex;align-items:center;gap:6px;color:var(--show-muted);white-space:nowrap;font-size:13px}
.sync-bar::before{width:8px;height:8px;border-radius:50%;background:var(--show-field-hover);content:""}
.sync-bar[data-online=true]::before{background:var(--show-ok)}
.foot-inline{display:none;align-items:center;gap:8px;margin-left:auto}
body[data-single=true] .foot-inline{display:inline-flex}
@media (max-width:860px){body{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}aside{max-height:30vh}main{margin:0 8px 8px}#canvas{padding:12px}}
`

function escapeHtml(text) {
  return String(text ?? "").replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char],
  )
}

function resolveText(inline, filePath, baseDir) {
  if (filePath) return readFileSync(resolve(baseDir, filePath), "utf8")
  return String(inline ?? "")
}

function normalizeSpec(raw, baseDir) {
  if (!raw || typeof raw !== "object") throw new Error("spec 必须为对象")
  const mode = raw.mode === "steps" ? "steps" : "compare"
  const title = String(raw.title ?? "设计预览").trim() || "设计预览"
  const subtitle = String(raw.subtitle ?? "").trim()
  const theme = raw.theme === "light" || raw.theme === "dark" ? raw.theme : "auto"
  const replayable = Boolean(raw.replayable)
  const css = resolveText(raw.css, raw.cssFile, baseDir)
  const script = resolveText(raw.script, raw.scriptFile, baseDir)

  const seenGroups = new Set()
  let groups = []

  if (mode === "steps") {
    const rawSteps = Array.isArray(raw.steps) ? raw.steps : []
    if (rawSteps.length === 0) throw new Error("steps 模式需要至少 1 条 steps")
    groups = rawSteps.map((step, index) => {
      const id = String(step.id ?? `step-${index + 1}`).trim()
      if (!id || seenGroups.has(id)) throw new Error(`步骤 id 缺失或重复：${id}`)
      seenGroups.add(id)
      const html = resolveText(step.html, step.htmlFile, baseDir)
      return {
        id,
        title: String(step.title ?? id),
        subtitle: String(step.subtitle ?? ""),
        section: String(step.group ?? ""),
        kind: "steps",
        pickable: false,
        layout: "tabs",
        options: [
          {
            id,
            title: String(step.title ?? id),
            summary: String(step.summary ?? ""),
            html,
          },
        ],
      }
    })
  } else {
    const rawGroups = Array.isArray(raw.groups)
      ? raw.groups
      : Array.isArray(raw.options)
        ? [{ id: "main", title, subtitle, layout: raw.layout, options: raw.options }]
        : []
    if (rawGroups.length === 0) throw new Error("compare 模式需要至少 1 个 groups 或 options")
    groups = rawGroups.map((group, index) => {
      const id = String(group.id ?? `group-${index + 1}`).trim()
      if (!id || seenGroups.has(id)) throw new Error(`分组 id 缺失或重复：${id}`)
      seenGroups.add(id)
      const rawOptions = Array.isArray(group.options) ? group.options : []
      if (rawOptions.length === 0) throw new Error(`分组 ${id} 至少需要 1 个 options`)
      const seenOptions = new Set()
      const options = rawOptions.map((option, optIndex) => {
        const optionId = String(option.id ?? `opt-${optIndex + 1}`).trim()
        if (!optionId || seenOptions.has(optionId)) {
          throw new Error(`分组 ${id} 中选项 id 缺失或重复：${optionId}`)
        }
        seenOptions.add(optionId)
        return {
          id: optionId,
          title: String(option.title ?? optionId),
          summary: String(option.summary ?? ""),
          html: resolveText(option.html, option.htmlFile, baseDir),
        }
      })
      const kind = group.kind === "before-after" ? "before-after" : "options"
      const pickable =
        typeof group.pickable === "boolean"
          ? group.pickable
          : kind === "before-after"
            ? false
            : options.length > 1
      const defaultLayout = kind === "before-after" ? "side" : "tabs"
      return {
        id,
        title: String(group.title ?? id),
        subtitle: String(group.subtitle ?? ""),
        section: String(group.section ?? ""),
        kind,
        pickable,
        layout: group.layout === "side" || group.layout === "tabs" ? group.layout : defaultLayout,
        options,
      }
    })
  }

  const id = createHash("sha256")
    .update(
      JSON.stringify([
        title,
        mode,
        groups.map((group) => [group.id, group.options.map((option) => option.id)]),
      ]),
    )
    .digest("hex")
    .slice(0, 16)

  return { id, mode, title, subtitle, theme, replayable, css, script, groups }
}

function buildStageMarkup(spec) {
  return spec.groups
    .map((group) => {
      const cards = group.options
        .map((option, idx) => {
          const target =
            spec.mode === "steps" ? group.id : `${group.id}/${option.id}`
          const baBadge =
            group.kind === "before-after" && idx < 2
              ? `<span class="ba-tag${idx === 1 ? " after" : ""}">${idx === 0 ? "现在" : "改后"}</span>`
              : ""
          const pickButton = group.pickable
            ? `<button type="button" class="pill-pick" data-card-pick="${escapeHtml(option.id)}">✓ 选这个</button>`
            : ""
          const head =
            spec.mode === "steps"
              ? option.summary
                ? `<div class="card-head" data-uncommentable><div class="card-meta"><div class="card-summary">${escapeHtml(option.summary)}</div></div></div>`
                : ""
              : `<div class="card-head" data-uncommentable><div class="card-meta"><div class="card-title">${baBadge}<span>${escapeHtml(option.title)}</span></div>${option.summary ? `<div class="card-summary">${escapeHtml(option.summary)}</div>` : ""}</div>${pickButton}</div>`
          return `<section class="card" data-group-id="${escapeHtml(group.id)}" data-option-id="${escapeHtml(option.id)}" data-comment-target="${escapeHtml(target)}" hidden>${head}<div class="card-body">${option.html}</div></section>`
        })
        .join("")
      return `<div class="cards" data-group-stage="${escapeHtml(group.id)}" data-layout="${group.layout}" hidden>${cards}</div>`
    })
    .join("")
}

function client() {
  const $ = (id) => document.getElementById(id)
  const spec = JSON.parse($("show-data").textContent)
  const { groups, mode } = spec
  const storeKey = `show-decisions:${spec.id}`
  const markLabels = { pick: "选这个", maybe: "备选", drop: "否决" }
  const state = {
    groupIndex: 0,
    optionByGroup: Object.fromEntries(groups.map((g) => [g.id, 0])),
    layoutByGroup: Object.fromEntries(groups.map((g) => [g.id, g.layout])),
    theme: spec.theme === "auto" ? "" : spec.theme,
  }
  let decisions = {}
  let remote = null
  let remoteTimer = 0
  const selectListeners = new Set()
  const replayListeners = new Set()

  const el = (tag, className, text) => {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text !== undefined) node.textContent = text
    return node
  }
  const currentGroup = () => groups[state.groupIndex]
  const currentOption = () => {
    const g = currentGroup()
    return g.options[state.optionByGroup[g.id] ?? 0] ?? g.options[0]
  }
  const entryOf = (groupId) =>
    decisions[groupId] ?? { picked: null, marks: {}, note: "", updatedAt: 0 }

  const saveLocal = () => {
    try {
      localStorage.setItem(storeKey, JSON.stringify(decisions))
    } catch {}
  }
  const showSync = (online) => {
    for (const node of document.querySelectorAll(".sync-bar")) {
      node.dataset.online = String(online)
      node.textContent = online ? "已同步" : "本地保存"
      node.title = online ? "选型与批注自动存回 Magpie" : "记录保存在当前浏览器，可点复制反馈"
    }
  }
  const pushRemote = () => {
    clearTimeout(remoteTimer)
    if (!remote) return
    remoteTimer = setTimeout(() => {
      remote.set({ title: spec.title, mode, items: decisions }).then(
        () => showSync(true),
        () => showSync(false),
      )
    }, 280)
  }
  const mergeRemote = (incoming) => {
    let changed = false
    for (const [id, entry] of Object.entries(incoming ?? {})) {
      if ((entry?.updatedAt ?? 0) <= (decisions[id]?.updatedAt ?? 0)) continue
      decisions[id] = entry
      changed = true
    }
    if (!changed) return
    saveLocal()
    renderAll()
  }
  const connectRemote = async () => {
    const runtime = window.magpie ?? window.claude
    const db = runtime?.db ?? (await runtime?.use?.("db"))
    if (!db) return
    const ref = db.doc(`show-decisions/${spec.id}`)
    const snap = await ref.get()
    const stored = snap.exists ? (snap.data()?.items ?? {}) : {}
    mergeRemote(stored)
    remote = ref
    showSync(true)
    if (
      Object.entries(decisions).some(([id, entry]) => entry.updatedAt > (stored[id]?.updatedAt ?? 0))
    ) {
      pushRemote()
    }
    ref.onSnapshot(
      (next) => mergeRemote(next.exists ? next.data()?.items : {}),
      () => showSync(false),
    )
  }

  const updateDecision = (groupId, updater) => {
    const prev = entryOf(groupId)
    const next = {
      picked: prev.picked ?? null,
      marks: { ...(prev.marks ?? {}) },
      note: prev.note ?? "",
      ...updater(prev),
      updatedAt: Date.now(),
    }
    decisions[groupId] = next
    saveLocal()
    pushRemote()
    renderAll()
  }

  const toggleMark = (groupId, optionId, mark) => {
    updateDecision(groupId, (prev) => {
      const marks = { ...(prev.marks ?? {}) }
      const current = marks[optionId]
      let picked = prev.picked ?? null
      if (current === mark) {
        delete marks[optionId]
        if (picked === optionId) picked = null
      } else {
        if (mark === "pick") {
          for (const [key, val] of Object.entries(marks)) {
            if (val === "pick") delete marks[key]
          }
          picked = optionId
        } else if (picked === optionId) {
          picked = null
        }
        marks[optionId] = mark
      }
      return { picked, marks }
    })
  }

  const resolvedTheme = () => {
    if (state.theme === "light" || state.theme === "dark") return state.theme
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light"
  }
  const applyTheme = () => {
    if (state.theme) {
      document.documentElement.dataset.theme = state.theme
    } else {
      delete document.documentElement.dataset.theme
    }
    const active = resolvedTheme()
    for (const button of $("themes").querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.dataset.themeKey === active))
    }
  }

  const visibleIndices = () => {
    const query = ($("search")?.value ?? "").trim().toLowerCase()
    return groups
      .map((_, index) => index)
      .filter((index) => {
        if (!query) return true
        const g = groups[index]
        return [g.id, g.title, g.subtitle, g.section, ...g.options.map((o) => o.title)].some((t) =>
          String(t ?? "")
            .toLowerCase()
            .includes(query),
        )
      })
  }

  const groupState = (group) => {
    const entry = entryOf(group.id)
    if (group.pickable) {
      if (entry.picked) return "pick"
      const values = Object.values(entry.marks ?? {})
      if (values.includes("maybe")) return "maybe"
      if (values.length > 0 && values.every((v) => v === "drop")) return "drop"
    }
    if (entry.note?.trim()) return "noted"
    return ""
  }

  const renderList = () => {
    const list = $("list")
    if (!list) return
    const scroll = list.scrollTop
    const nodes = []
    let lastSection = ""
    for (const index of visibleIndices()) {
      const g = groups[index]
      if (g.section && g.section !== lastSection) {
        lastSection = g.section
        nodes.push(el("div", "section-label", g.section))
      }
      const row = el("button", "item")
      row.type = "button"
      row.dataset.state = groupState(g)
      row.setAttribute("aria-current", String(index === state.groupIndex))
      const entry = entryOf(g.id)
      const pickedOpt = g.pickable && entry.picked ? g.options.find((o) => o.id === entry.picked) : null
      const badge =
        mode === "steps"
          ? `${index + 1}`
          : pickedOpt
            ? "已选"
            : g.pickable && g.options.length > 1
              ? `${g.options.length}案`
              : ""
      row.append(
        el("i", "dot"),
        el("span", "label", g.title),
        el("span", "mono badge", badge),
        el("span", "meta", pickedOpt ? `选：${pickedOpt.title}` : g.subtitle || g.id),
      )
      row.onclick = () => selectGroup(index)
      nodes.push(row)
    }
    list.replaceChildren(...nodes)
    list.scrollTop = scroll
    list.querySelector("[aria-current=true]")?.scrollIntoView({ block: "nearest" })
    $("progress").textContent = `${state.groupIndex + 1} / ${groups.length}`
  }

  const renderTop = () => {
    const g = currentGroup()
    $("title").textContent = g.title
    $("subtitle").textContent = g.subtitle || (mode === "steps" ? `第 ${state.groupIndex + 1} / ${groups.length} 步` : `${g.options.length} 个候选方案`)

    const optBar = $("option-tabs")
    const layoutBar = $("layout-toggle")
    if (mode === "compare" && g.options.length > 1) {
      optBar.hidden = false
      layoutBar.hidden = false
      const activeIdx = state.optionByGroup[g.id] ?? 0
      const entry = entryOf(g.id)
      optBar.replaceChildren(
        ...g.options.map((opt, idx) => {
          const btn = el("button", "", `${idx + 1}. ${opt.title}`)
          btn.type = "button"
          btn.setAttribute("aria-pressed", String(state.layoutByGroup[g.id] !== "side" && idx === activeIdx))
          if (g.pickable && entry.picked === opt.id) btn.textContent = `✓ ${idx + 1}. ${opt.title}`
          btn.onclick = () => {
            state.layoutByGroup[g.id] = "tabs"
            state.optionByGroup[g.id] = idx
            renderAll()
            notifyChange()
          }
          return btn
        }),
      )
      for (const btn of layoutBar.querySelectorAll("button")) {
        btn.setAttribute("aria-pressed", String(btn.dataset.layout === state.layoutByGroup[g.id]))
      }
    } else {
      optBar.hidden = true
      layoutBar.hidden = true
    }
  }

  const renderStage = () => {
    const g = currentGroup()
    const layout = state.layoutByGroup[g.id] ?? "tabs"
    const activeIdx = state.optionByGroup[g.id] ?? 0
    const entry = entryOf(g.id)

    for (const stage of document.querySelectorAll("[data-group-stage]")) {
      const isCurrent = stage.dataset.groupStage === g.id
      stage.hidden = !isCurrent
      if (!isCurrent) continue
      stage.dataset.layout = layout
      const cards = [...stage.querySelectorAll(":scope > .card")]
      cards.forEach((card, idx) => {
        const optionId = card.dataset.optionId
        card.hidden = layout === "tabs" && idx !== activeIdx
        const mark = g.pickable ? (entry.marks?.[optionId] ?? "") : ""
        card.dataset.mark = mark
        const pickBtn = card.querySelector("[data-card-pick]")
        if (pickBtn) {
          pickBtn.setAttribute("aria-pressed", String(mark === "pick"))
          pickBtn.textContent = mark === "pick" ? "✓ 已选" : "✓ 选这个"
        }
      })
    }
  }

  const renderBottom = () => {
    const g = currentGroup()
    const opt = currentOption()
    const entry = entryOf(g.id)
    const controls = $("controls")

    if (mode === "compare") {
      const activeMark = entry.marks?.[opt.id] ?? ""
      const layout = state.layoutByGroup[g.id] ?? "tabs"
      controls.replaceChildren()
      if (g.pickable && (layout === "tabs" || g.options.length === 1)) {
        for (const [key, label] of Object.entries(markLabels)) {
          const btn = el("button", "act", key === "pick" ? `✓ ${label}` : label)
          btn.type = "button"
          btn.dataset.mark = key
          btn.setAttribute("aria-pressed", String(activeMark === key))
          btn.onclick = () => toggleMark(g.id, opt.id, key)
          controls.append(btn)
        }
      }
      if (groups.length > 1) {
        const nextBtn = el("button", "act primary", "下一组 >")
        nextBtn.type = "button"
        nextBtn.title = "Shift+Tab"
        nextBtn.onclick = () => stepGroup(1)
        controls.append(nextBtn)
      }
    } else {
      const prevBtn = el("button", "act", "< 上一步")
      prevBtn.type = "button"
      prevBtn.disabled = state.groupIndex <= 0
      prevBtn.onclick = () => stepGroup(-1)
      const nextBtn = el("button", "act primary", "下一步 >")
      nextBtn.type = "button"
      nextBtn.disabled = state.groupIndex >= groups.length - 1
      nextBtn.onclick = () => stepGroup(1)
      controls.replaceChildren(prevBtn, nextBtn)
    }

    const note = $("note")
    if (document.activeElement !== note) note.value = entry.note ?? ""
  }

  const renderAll = () => {
    applyTheme()
    renderList()
    renderTop()
    renderStage()
    renderBottom()
  }

  const notifyChange = () => {
    const g = currentGroup()
    const opt = currentOption()
    const payload = {
      mode,
      groupId: g.id,
      groupIndex: state.groupIndex,
      optionId: opt.id,
      optionIndex: state.optionByGroup[g.id] ?? 0,
      theme: resolvedTheme(),
    }
    for (const fn of selectListeners) {
      try {
        fn(payload)
      } catch {}
    }
    window.dispatchEvent(new CustomEvent("show:change", { detail: payload }))
  }

  const triggerReplay = () => {
    const g = currentGroup()
    const opt = currentOption()
    const payload = { mode, groupId: g.id, optionId: opt.id }
    for (const fn of replayListeners) {
      try {
        fn(payload)
      } catch {}
    }
    window.dispatchEvent(new CustomEvent("show:replay", { detail: payload }))
  }

  const selectGroup = (index) => {
    state.groupIndex = Math.max(0, Math.min(groups.length - 1, index))
    renderAll()
    notifyChange()
  }
  const stepGroup = (delta) => {
    const order = visibleIndices()
    if (order.length <= 1) return
    const pos = order.indexOf(state.groupIndex)
    const nextPos =
      mode === "steps"
        ? Math.max(0, Math.min(order.length - 1, (pos < 0 ? 0 : pos) + delta))
        : ((pos < 0 ? 0 : pos) + delta + order.length) % order.length
    selectGroup(order[nextPos])
  }

  const buildFeedbackText = () => {
    const lines = [`# ${spec.title} 反馈`]
    for (const g of groups) {
      const entry = entryOf(g.id)
      const picked = g.pickable && entry.picked ? g.options.find((o) => o.id === entry.picked) : null
      const extras = g.pickable
        ? Object.entries(entry.marks ?? {})
            .filter(([optId, mark]) => mark !== "pick" && optId)
            .map(([optId, mark]) => {
              const opt = g.options.find((o) => o.id === optId)
              return `${opt?.title ?? optId}:${markLabels[mark] ?? mark}`
            })
        : []
      const note = entry.note?.trim()
      if (!picked && extras.length === 0 && !note) continue
      const summary = [
        picked ? `选定「${picked.title}」` : "",
        extras.length ? extras.join("、") : "",
        note ? `意见：${note}` : "",
      ]
        .filter(Boolean)
        .join("；")
      lines.push(`- ${g.title}（${g.id}）：${summary}`)
    }
    return lines.length > 1 ? lines.join("\n") : `${lines[0]}\n- 暂无选型或批注`
  }

  document.addEventListener("click", (event) => {
    const pickBtn = event.target.closest?.("[data-card-pick]")
    if (pickBtn) {
      const card = pickBtn.closest(".card")
      if (card) toggleMark(card.dataset.groupId, card.dataset.optionId, "pick")
    }
  })

  for (const btn of $("themes").querySelectorAll("button")) {
    btn.onclick = () => {
      state.theme = btn.dataset.themeKey
      applyTheme()
      notifyChange()
    }
  }
  for (const btn of $("layout-toggle").querySelectorAll("button")) {
    btn.onclick = () => {
      state.layoutByGroup[currentGroup().id] = btn.dataset.layout
      renderAll()
    }
  }
  $("replay").onclick = () => triggerReplay()
  $("search")?.addEventListener("input", () => renderList())
  $("note").addEventListener("input", (event) => {
    updateDecision(currentGroup().id, () => ({ note: event.target.value }))
  })
  for (const copyBtn of document.querySelectorAll("[data-copy-feedback]")) {
    copyBtn.onclick = async () => {
      const text = buildFeedbackText()
      try {
        await navigator.clipboard.writeText(text)
        const original = copyBtn.textContent
        copyBtn.textContent = "已复制"
        setTimeout(() => {
          copyBtn.textContent = original
        }, 1200)
      } catch {
        window.prompt("复制以下反馈：", text)
      }
    }
  }

  document.addEventListener("keydown", (event) => {
    const tag = document.activeElement?.tagName
    if (tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.isContentEditable) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.shiftKey && event.key === "Tab") {
      event.preventDefault()
      stepGroup(1)
      return
    }
    if ((event.key === "r" || event.key === "R") && !$("replay").hidden) {
      triggerReplay()
      return
    }
    if (mode === "steps" && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault()
      stepGroup(event.key === "ArrowRight" ? 1 : -1)
      return
    }
    if (mode === "compare" && /^[1-9]$/.test(event.key)) {
      const g = currentGroup()
      const idx = Number(event.key) - 1
      if (idx < g.options.length) {
        state.layoutByGroup[g.id] = "tabs"
        state.optionByGroup[g.id] = idx
        renderAll()
        notifyChange()
      }
    }
  })

  window.ShowKit = {
    mode,
    getTheme: resolvedTheme,
    onSelect: (fn) => {
      selectListeners.add(fn)
      return () => selectListeners.delete(fn)
    },
    onReplay: (fn) => {
      replayListeners.add(fn)
      $("replay").hidden = false
      return () => {
        replayListeners.delete(fn)
        if (!spec.replayable && replayListeners.size === 0) $("replay").hidden = true
      }
    },
    select: (groupIndex, optionIndex) => {
      state.groupIndex = Math.max(0, Math.min(groups.length - 1, groupIndex))
      if (typeof optionIndex === "number") {
        const g = currentGroup()
        state.optionByGroup[g.id] = Math.max(0, Math.min(g.options.length - 1, optionIndex))
      }
      renderAll()
      notifyChange()
    },
  }

  try {
    decisions = JSON.parse(localStorage.getItem(storeKey)) ?? {}
  } catch {}
  showSync(false)
  renderAll()
  notifyChange()
  connectRemote().catch(() => {})
}

export function renderShowHtml(rawSpec, { baseDir = process.cwd() } = {}) {
  const spec = normalizeSpec(rawSpec, baseDir)
  const single = spec.groups.length === 1
  const stageMarkup = buildStageMarkup(spec)
  const dataPayload = JSON.stringify({
    id: spec.id,
    mode: spec.mode,
    title: spec.title,
    subtitle: spec.subtitle,
    theme: spec.theme,
    replayable: spec.replayable,
    groups: spec.groups.map((group) => ({
      id: group.id,
      title: group.title,
      subtitle: group.subtitle,
      section: group.section,
      kind: group.kind,
      pickable: group.pickable,
      layout: group.layout,
      options: group.options.map((option) => ({
        id: option.id,
        title: option.title,
        summary: option.summary,
      })),
    })),
  }).replaceAll("<", "\\u003c")

  const customCss = spec.css ? `<style id="show-custom-css">${spec.css}</style>` : ""
  const customScript = spec.script
    ? `<script id="show-custom-script">\n${spec.script.replaceAll("</script", "<\\/script")}\n</script>`
    : ""

  return `<!doctype html>
<html lang="zh-CN"${spec.theme !== "auto" ? ` data-theme="${spec.theme}"` : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(spec.title)}</title>
<style>${CSS}</style>
${customCss}
</head>
<body data-single="${String(single)}">
<aside data-uncommentable>
  <div class="head"><h1>${escapeHtml(spec.title)}</h1><span id="progress" class="mono"></span></div>
  <input id="search" type="search" placeholder="筛选" aria-label="筛选分组或步骤">
  <nav id="list" aria-label="大纲"></nav>
  <div class="foot"><span class="sync-bar"></span><button type="button" class="act" data-copy-feedback>复制反馈</button></div>
</aside>
<main>
  <div class="bar top" data-uncommentable>
    <div class="name"><div id="title"></div><div id="subtitle"></div></div>
    <div id="option-tabs" class="seg" role="group" aria-label="方案切换" hidden></div>
    <div id="layout-toggle" class="seg" role="group" aria-label="视图方式" hidden>
      <button type="button" data-layout="tabs">单看</button><button type="button" data-layout="side">并排</button>
    </div>
    <div id="themes" class="seg" role="group" aria-label="主题">
      <button type="button" data-theme-key="light">Light</button><button type="button" data-theme-key="dark">Dark</button>
    </div>
    <button type="button" id="replay" class="act" title="快捷键 R"${spec.replayable ? "" : " hidden"}>重播</button>
  </div>
  <div id="canvas"><div id="stage">${stageMarkup}</div></div>
  <div class="bar bottom" data-uncommentable>
    <div id="controls" role="group" aria-label="裁决与导航"></div>
    <input id="note" type="text" placeholder="写一句修改意见或备注" aria-label="修改意见">
    <div class="foot-inline"><span class="sync-bar"></span><button type="button" class="act" data-copy-feedback>复制反馈</button></div>
  </div>
</main>
<script type="application/json" id="show-data">${dataPayload}</script>
<script>(${client})()</script>
${customScript}
</body>
</html>
`
}

function main() {
  const [specPath, outputPath] = process.argv.slice(2)
  if (!specPath || !outputPath) {
    console.error("用法: node render-show.mjs <spec.json> <output.html>")
    process.exit(2)
  }
  const source = resolve(specPath)
  const output = resolve(outputPath)
  const html = renderShowHtml(JSON.parse(readFileSync(source, "utf8")), {
    baseDir: dirname(source),
  })
  mkdirSync(dirname(output), { recursive: true })
  writeFileSync(output, html)
  console.log(output)
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main()
