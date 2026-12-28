---
name: show-me
description: Help the user understand the current topic visually with concise diagrams, code-shape sketches, and focused HTML artifacts.
disable-model-invocation: false
---

Help the user understand the current topic of conversation visually. Skip the preamble and keep prose brief. Pick the smallest view that makes the key point clear.

## Lightweight views (inline in chat)

- **Logic or algorithm** → pseudocode:

```text
on(save)
  if content is unchanged
    return cached result
  write new content
  return fresh result
```

- **Runtime control flow** → call tree:

```text
submitForm
  createSession
    persistPrompt
    launchAgent
  navigateToSession
```

- **UI structure** → component tree with state and module boundaries:

```tsx
<SessionPage> (apps/example/src/routes/session.tsx)
  useSessionEvents()
  <SessionToolbar>
    <RunSkillButton> (packages/ui)
```

- **File responsibility / refactor** → shallow file tree or `diff` matching the surrounding shape (component diff, file-layout diff, call-tree diff, control-flow diff).
- **Interactions / data flow** → Mermaid (`flowchart`, `sequenceDiagram`, `stateDiagram-v2`).
- **Copyable target shape** → whole code block when most of it is new or omitted context would hide ownership.

## Interactive HTML prototypes & visual explainers

When a UI design comparison, state inventory, interactive prototype, or multi-step architecture flow is too rich for Mermaid, produce one focused HTML page.

### 1. Choose whether to use the shell script

- **Use `scripts/render-show.mjs` (relative to this skill directory)** for multi-option comparisons, before/after interactive demos, or multi-step explainers. The shell handles `LXGW WenKai` / `JetBrains Mono` typography, Light/Dark switching, keyboard shortcuts (`1-9`, `Shift+Tab`, `←/→`, `R`), side-by-side vs single view, `data-uncommentable` chrome, Magpie `db` (`show-decisions`) + pin `comments` sync, and local fallback copy.
- **Write a standalone minimal HTML** only for a simple one-page infographic, chart, or static diagram that needs no switching or feedback.

Write a `spec.json` and render:

```json
{
  "title": "输入框方案对比",
  "mode": "compare",
  "cssFile": "demo.css",
  "scriptFile": "demo.js",
  "groups": [
    {
      "id": "toolbar",
      "title": "底部工具栏",
      "layout": "side",
      "options": [
        { "id": "compact", "title": "方案 A · 紧凑单行", "summary": "信息密度高", "htmlFile": "compact.html" },
        { "id": "split", "title": "方案 B · 双行分栏", "htmlFile": "split.html" }
      ]
    }
  ]
}
```

For multi-step flows, set `"mode": "steps"` and provide `"steps": [{ "id", "group", "title", "summary", "html" | "htmlFile" }]`. Fragments may style with `--show-frame / --show-canvas / --show-panel / --show-card / --show-line / --show-text / --show-muted / --show-accent / --show-ok / --show-warn / --show-bad` and hook `window.ShowKit.onSelect(fn)` / `window.ShowKit.onReplay(fn)`.

```sh
node scripts/render-show.mjs <spec.json> <output.html>
```

### 2. Self-check & deliver

- **With Magpie**: publish via `publish_artifact` with `capabilities: {"db": {}, "comments": {}}`, then run `artifact_check` to confirm zero JS/runtime errors before handing it to the user. When reading feedback later, check both `artifact_data` (`show-decisions` collection) and `artifact_comments`.
- **Without Magpie**: open the generated local HTML and ask the user to click「复制反馈」to paste back selections and notes.

### Guidance

Match the product's colors, typography, spacing, and real labels/data; support light and dark themes. Keep only the calls, files, props, states, and boundaries needed to resolve the current discussion point—don't overwhelm the user.
