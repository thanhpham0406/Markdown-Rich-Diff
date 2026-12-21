# Markdown Rich Diff Preview

> **Stop reviewing raw Markdown diffs.** Review rendered documents, tables, frontmatter, and Mermaid diagrams directly inside VS Code.

[![Version](https://img.shields.io/badge/version-0.4.0-blue.svg)](#)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](#)
[![Offline](https://img.shields.io/badge/100%25%20offline-zero%20telemetry-brightgreen.svg)](#privacy--performance)

Reviewing Markdown changes in raw Git diff is noisy—especially when reviewing AI-generated specs, RFCs, design docs, and Mermaid diagrams. **Markdown Rich Diff Preview** renders your Markdown changes cleanly in a native Webview that matches your VS Code theme.

### Side-by-Side View (Frontmatter, Mermaid, Tables)

![Side-by-side rendered Markdown diff](media/demo-side-by-side.jpg)

### Inline View (Mermaid Compare, Code Diff, Task Lists)

![Inline rendered Markdown diff](media/demo-inline.jpg)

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
- **Table of Contents (TOC):** Sidebar listing `h1`–`h4` headings with dots marking every section that contains changes.
- **Only changes filter:** Hide unchanged paragraphs, tables, and lists with one click while keeping relevant section headings for context.
- **Auto-refresh:** Watches both editor buffers and disk changes, updating automatically when an AI coding assistant edits a `.md` file.

### Complete Markdown & Git Support
- **Flexible Git base ref:** Click the ref selector in the toolbar to compare against `HEAD`, `Staged (Index)`, any local branch, or the last 20 commits.
- **Rich Markdown rendering:** GFM tables (`<thead>`/`<tbody>`), nested lists, task lists (`- [x]`), syntax highlighting (`highlight.js`), local images, and structured YAML frontmatter diffs.

---

## Quick Start

1. Open any `.md` file inside a Git repository.
2. Click the **Open Rendered Diff** (`$(diff)`) button in the top-right editor title bar—or press **`Cmd+Alt+D`** (macOS) / **`Ctrl+Alt+D`** (Windows/Linux).
3. You can also right-click any `.md` file in the **Explorer** or **Source Control** panel and choose **Open Rendered Diff**.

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
| `mdRenderedDiff.autoRefresh` | `boolean` | `true` | Auto-refresh when the file changes in editor or on disk |

---

## Privacy & Performance

- **100% Offline:** Mermaid and syntax highlighting are bundled locally inside the extension.
- **Zero Telemetry:** No network requests, analytics, or external services—your documents never leave your machine.
