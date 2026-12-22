<h1 align="center">Markdown Rich Diff Preview</h1>

<p align="center">
  <strong>Stop reviewing raw Markdown diffs.</strong><br />
  Review rendered documents, tables, frontmatter, and Mermaid diagrams directly inside VS Code.
</p>

<p align="center">
  <a href="https://marketplace.visualstudio.com/items?itemName=thanhpham0406.vscode-md-diff">
    <img src="https://img.shields.io/visual-studio-marketplace/v/thanhpham0406.vscode-md-diff?style=flat-square&color=38bdf8&label=Marketplace" alt="VS Code Marketplace Version" />
  </a>
  <a href="https://marketplace.visualstudio.com/items?itemName=thanhpham0406.vscode-md-diff">
    <img src="https://img.shields.io/visual-studio-marketplace/i/thanhpham0406.vscode-md-diff?style=flat-square&color=34d399&label=Installs" alt="Installs" />
  </a>
  <a href="https://github.com/thanhpham0406/Markdown-Rich-Diff/blob/main/LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-818cf8?style=flat-square" alt="License: MIT" />
  </a>
  <a href="#privacy--performance">
    <img src="https://img.shields.io/badge/100%25%20offline-zero%20telemetry-22c55e?style=flat-square" alt="100% Offline" />
  </a>
</p>

<p align="center">
  <img src="media/demo-side-by-side.png" alt="Side-by-side rendered Markdown diff" width="92%" />
</p>

---

Reviewing Markdown changes in raw Git diff is noisy—especially when reviewing AI-generated specs, RFCs, design docs, and Mermaid diagrams. **Markdown Rich Diff Preview** renders your Markdown changes cleanly in a native Webview that matches your VS Code theme.

### Inline View — Mermaid Compare, Code Diff & Task Lists

<p align="center">
  <img src="media/demo-inline.png" alt="Inline rendered Markdown diff" width="92%" />
</p>

---

## Why Use Markdown Rich Diff Preview?

| Capability | Raw Git Diff | Markdown Rich Diff Preview |
| --- | :---: | :---: |
| Word-level inline highlights on rendered prose | — | ✅ |
| Structure-aware table diff (cell & row highlights) | — | ✅ |
| Visual **Mermaid diagram** comparison (Old vs New + Code + Zoom) | — | ✅ |
| Key–value YAML frontmatter diff | — | ✅ |
| Table of Contents (TOC) with changed-section indicators | — | ✅ |
| **Only changes** mode for long documents | — | ✅ |
| Compare against `HEAD`, `Staged`, any branch, or recent commits | ✅ | ✅ |

---

## Key Features

### Inline & Side-by-Side Rendered Diff
- **Inline mode (default):** Single-column rendered preview with subtle green additions and red strikethrough deletions.
- **Side-by-side mode:** Block-aligned two-column comparison with sticky headers (`Old` / `New`) and a clean center divider.

### Mermaid Diagram Comparison (100% Offline)
- Automatically detects ```` ```mermaid ```` blocks—no external CDN or internet required.
- Switch each diagram between **`Diagram`**, **`Code`**, and **`Both`** (synchronized across both columns in Side-by-side mode).
- Click **`Zoom`** (or click any diagram/image) to open a full-viewport **Zoom & Pan Lightbox** with scroll-wheel zoom and drag-to-pan.

### Built for Long Documents & AI Coding Workflows
- **PR-Style Review Comments → Copy Review Prompt (100% Offline):** Hover any block and click **`+ Comment`** to leave GitHub PR-style review notes (with Resolve, Edit, and Delete). Open the **Review** drawer on the toolbar to review all notes, add an optional General Note, and click **Copy Review Prompt** to paste a structured prompt directly into Antigravity, Cursor, Claude Code, or Copilot.
- **✦ Explain Change (Opt-in AI):** Hover any added, removed, or modified block—especially **Mermaid diagrams**, **tables**, and **frontmatter**—and click **`✦ Explain`** for a concise streamed explanation right beneath the block. Works with **VS Code AI (`vscode.lm` / Copilot)** or **local Ollama / OpenAI-compatible BYOK** endpoints.
- **Table of Contents (TOC):** Sidebar listing `h1`–`h4` headings with dots marking every section that contains changes.
- **Only changes filter:** Hide unchanged paragraphs, tables, and lists with one click while keeping relevant section headings for context.
- **Auto-refresh:** Watches both editor buffers and disk changes, updating automatically when an AI coding assistant edits a `.md` file.

### Direct Editing, Insert Between Blocks & Styling Suggestions
- **Edit directly in the preview:** Hover any block in the Working Tree pane (or double-click / toggle **Edit** on the toolbar) to edit Markdown, raw HTML, tables, Mermaid, KaTeX, or frontmatter in place using **Split Live Preview**, **Visual (WYSIWYG)**, or **Markdown** modes.
- **Insert block between blocks:** Hover the gap between any two blocks (or above the first block) and click **`+ Add block`** to insert a new block right in place.
- **Styling Suggestion Bar & `/` Slash Commands:** One-click Bold, Italic, Link, Alerts, Tables, Math, HTML Center, and **Image Picker** (replace existing images or insert new ones from your workspace). Type `/` on a new line for Notion-style styling autocomplete.

### Preview Themes, KaTeX Math & GitHub Alerts (100% Offline)
- **3 Built-in Preview Themes:** Switch anytime on the toolbar between **VS Code**, **GitHub**, and **Paper** (warm editorial background with Serif typography).
- **Offline KaTeX Math:** Renders inline (`$x + 12$`) and display (`$$...$$`) LaTeX equations with bundled KaTeX assets.
- **GitHub Alerts & Raw HTML:** Styled `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]` callouts, safe raw HTML rendering, and true Old vs New image comparison loaded directly from Git.

### Complete Markdown & Git Support
- **Flexible Git base ref:** Click the ref selector in the toolbar to compare against `HEAD`, `Staged (Index)`, any local branch, or the last 20 commits.
- **Rich Markdown rendering:** GFM tables (`<thead>`/`<tbody>`), nested lists, task lists (`- [x]`), syntax highlighting (`highlight.js`), local images, and structured YAML frontmatter diffs.

---

## Quick Start

<p align="center">
  <img src="media/demo-quickstart.gif" alt="Quick Start: Open Rendered Diff, switch themes, and edit directly" width="90%" />
</p>

1. Open any `.md` file inside a Git repository.
2. Click the **Open Rendered Diff** (`$(diff)`) button in the top-right editor title bar—or press **`Cmd+Alt+D`** (macOS) / **`Ctrl+Alt+D`** (Windows/Linux).
3. You can also right-click any `.md` file in the **Explorer** or **Source Control → Changes** panel and choose **Open Rendered Diff**.

---

## Keyboard Shortcuts

### Opening Diff
| Action | macOS | Windows / Linux |
| --- | --- | --- |
| Open Rendered Diff (in Markdown editor) | `Cmd + Alt + D` | `Ctrl + Alt + D` |

### Inside the Diff View
| Key | Action |
| --- | --- |
| `n` / `j` | Jump to next change |
| `p` / `k` | Jump to previous change |
| `+` / `-` | Zoom in / out (in Zoom Lightbox) |
| `0` | Reset zoom & pan |
| `Esc` | Close Zoom Lightbox |

---

## Configuration

| Setting | Type | Default | Description |
| --- | --- | --- | --- |
| `mdRenderedDiff.defaultViewMode` | `"inline" \| "side-by-side"` | `"inline"` | Default diff layout when opening a tab |
| `mdRenderedDiff.defaultShowToc` | `boolean` | `false` | Open the TOC sidebar automatically |
| `mdRenderedDiff.defaultOnlyChanges` | `boolean` | `false` | Start with unchanged blocks hidden |
| `mdRenderedDiff.defaultMermaidView` | `"both" \| "diagram" \| "code"` | `"both"` | Default view for modified Mermaid diagrams |
| `mdRenderedDiff.previewTheme` | `"auto" \| "github" \| "paper"` | `"auto"` | Preview reading theme (`VS Code`, `GitHub`, or editorial `Paper`) |
| `mdRenderedDiff.openLocation` | `"active" \| "beside"` | `"active"` | Open in the current editor tab group or split beside |
| `mdRenderedDiff.autoRefresh` | `boolean` | `true` | Auto-refresh when the file changes in editor or on disk |
| `mdRenderedDiff.aiProvider` | `"auto" \| "vscode" \| "openai-compatible"` | `"auto"` | AI provider for **Explain Change** (`auto` prefers VS Code AI, falls back to Ollama/OpenAI-compatible) |
| `mdRenderedDiff.aiEndpoint` | `string` | `"http://localhost:11434/v1/chat/completions"` | Chat Completions URL for Ollama, LM Studio, OpenAI, or OpenRouter |
| `mdRenderedDiff.aiModel` | `string` | `""` | Model name for **Explain Change** (e.g. `llama3.2`, `qwen2.5:7b`, `gpt-4o-mini`) |
| `mdRenderedDiff.aiApiKey` | `string` | `""` | Optional Bearer API key for cloud OpenAI-compatible endpoints |
| `mdRenderedDiff.aiLanguage` | `string` | `"auto"` | Response language for **Explain Change** (`auto`, `English`, `Vietnamese`, etc.) |

---

## Privacy & Performance

- **100% Offline Core:** Diffing, Mermaid, KaTeX, syntax highlighting, and **PR-Style Review Comments → Copy Review Prompt** run 100% locally inside the extension.
- **Opt-in AI Only:** **Explain Change** only runs when you explicitly click `✦ Explain`, and supports local LLMs (Ollama / LM Studio) as well as VS Code's built-in `vscode.lm`.
- **Zero Telemetry:** No analytics, tracking, or background network requests.
