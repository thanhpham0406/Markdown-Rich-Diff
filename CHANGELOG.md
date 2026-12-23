# Changelog

## 0.7.1

- Fixed **Paper** preview theme readability: crisp dark ink for inline code, code blocks, Mermaid source diff, syntax highlighting (`highlight.js`), card controls, and diff highlights, plus a clean light Mermaid diagram canvas and light node styling when VS Code is in Dark Mode.
- Redesigned **GitHub** preview theme with authentic GitHub Dark (`#0d1117` / `#161b22`) and GitHub Light (`#ffffff` / `#f6f8fa`) palettes, heading dividers, pill inline code, bordered zebra tables, and GitHub diff tints so **VS Code**, **GitHub**, and **Paper** themes are clearly distinct.

## 0.7.0

- Added **PR-Style Review Comments → Copy Review Prompt**: hover any block (Inline or Side-by-side) and click **+ Comment** to leave inline PR-style review notes with Resolve/Reopen, Edit, and Delete; open the **PR Review Drawer** on the toolbar to add an optional General Note, preview the prompt, and copy a structured review prompt (with line numbers, section headings, and before/after diff snippets) to paste directly into any AI coding agent (Antigravity, Cursor, Claude Code, Copilot). Comments persist per file in `workspaceState`.
- Added **✦ Explain Change** (opt-in AI): hover any added, removed, or modified block (especially Mermaid diagrams, tables, and frontmatter) and click **✦ Explain** to stream a concise explanation right below the block. Supports **VS Code Language Model API (`vscode.lm` / Copilot)** and **Ollama / OpenAI-compatible BYOK** endpoints (`mdRenderedDiff.aiProvider`, `aiEndpoint`, `aiModel`, `aiApiKey`, `aiLanguage`) with SHA-256 diff caching.
- Added **Insert Block Between Blocks**: hover the gap between any two blocks (or above the first block) to click **+ Add block** and open the inline editor directly in place with automatic Markdown blank-line spacing.

## 0.6.1

- Added **3 editing modes** inside the inline block editor: **Split** (Markdown + real-time Live Preview using the extension's full Markdown, KaTeX, GitHub Alerts, and Mermaid renderer), **Visual** (WYSIWYG formatted editing), and **Markdown** (code-only).
- Fixed newly imported images not rendering when selected from folders outside the workspace (`localResourceRoots` is now updated dynamically) or when filenames contain spaces (`%20` encoding & `decodeURIComponent`).

## 0.6.0

- Added **Direct Inline Block Editing** in the Working Tree pane (hover any block and click **Edit**, double-click a block, or toggle **Edit** mode on the toolbar) supporting Markdown, raw HTML, tables, Mermaid diagrams, KaTeX math, frontmatter, and adding new blocks at the end of the document.
- Added a **Styling Suggestion Bar** (Bold, Italic, Strikethrough, Code, Link, Heading, Lists, Checklists, Alerts, Tables, Math, HTML Center) + **Workspace Image Picker** (replace existing `<img>` / Markdown images or insert new ones) and Notion-style **`/` Slash Commands**.
- Changed default diff opening behavior to **`ViewColumn.Active`** (opens as a normal tab in the current editor group instead of splitting layout), configurable via `mdRenderedDiff.openLocation`.
- Refined `editor/title` and `scm/resourceState/context` menu filtering so the inline diff icon appears strictly on Markdown files (`.md`, `.markdown`, `.mdx`).
- Added an animated end-to-end Quick Start tour GIF (`media/demo-quickstart.gif`) in `README.md`.

## 0.5.0

- Added **Preview Themes** switcher on the toolbar (and `mdRenderedDiff.previewTheme` setting): **VS Code** (`auto`), **GitHub** (`github`), and **Paper** (`paper` warm-paper editorial Serif theme).
- Added 100% offline **KaTeX LaTeX math** rendering for inline (`$...$`) and display (`$$...$$`) equations.
- Added **GitHub Alerts** callout rendering (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`, `> [!WARNING]`, `> [!CAUTION]`), code block language labels, and refined horizontal-rule table styling.
- Fixed raw HTML rendering (with XSS sanitization) and HTML `<img src="...">` path rewriting.
- Fixed base-ref image diffing: deleted or modified images on the **Old** side are now loaded directly from Git (`git show`) instead of the current working tree.
- Refreshed Marketplace icon, README layout, and framed demo screenshots.

## 0.4.0

- Added 5 extension settings (`defaultViewMode`, `defaultShowToc`, `defaultOnlyChanges`, `defaultMermaidView`, `autoRefresh`) for the VS Code **Features** tab.
- Added keyboard shortcut (`Cmd+Alt+D` on macOS, `Ctrl+Alt+D` on Windows/Linux) to open Rendered Diff from any Markdown editor.
- Added dark `galleryBanner` matching the extension icon and polished `README.md` for the Marketplace **Details** tab.

## 0.3.1

- Enhanced Mermaid diagram styling with crisp accent borders, distinct decision node colors, subtle drop shadows, and readable edge labels.
- Fixed Zoom Lightbox sizing so Mermaid diagrams open full-width (~86% viewport) by default instead of shrinking.

## 0.3.0

- Redesigned UI/UX for a cleaner, production-ready look:
  - Ghost buttons, pill segmented controls, crisp SVG icons, and subtle toolbar dividers.
  - Softer diff tints and removed nested box borders on Mermaid and Frontmatter cards.
  - Sticky two-column header (`Old` / `New`) with subtle center column divider in Side-by-side mode.
  - Structured key–value Frontmatter table with word-level value highlights.
  - Custom Mermaid `themeVariables` for sharper node contrast and readable edge labels in Dark and Light themes.
  - Refined Markdown typography and spacing.

## 0.2.1

- Added **Diagram | Code | Both** toggle buttons on every Mermaid card (synchronized across both columns in Side-by-side mode) to compare visual diagrams and Mermaid source diff simultaneously.
- Added **Zoom & Pan Lightbox** (`🔍 Zoom` button or click on any Mermaid diagram / image) with scroll-wheel zoom, drag-to-pan, and keyboard shortcuts (`+`, `-`, `0`, `Esc`).

## 0.2.0

- Added offline **Mermaid diagram comparison**: side-by-side Old vs New diagram visual diff with an inline Source diff toggle.
- Added **Table of Contents (TOC)** sidebar with change indicators per section.
- Added **Only changes** filter mode to hide unchanged sections when reviewing long documents.
- Added **Git ref selector** to compare against `HEAD`, `Staged (Index)`, any local branch, or the last 20 commits.
- Added **syntax highlighting** (`highlight.js`), **task list** checkboxes, and **local image** rendering.
- Improved Markdown table diff to preserve `<thead>` and `<tbody>` structure.

## 0.1.0

- Initial release with Inline and Side-by-side rendered Markdown diff against `git HEAD`.
- Structure-aware diffing for paragraphs, headings, tables, lists, code blocks, and YAML frontmatter.
- Prev/Next change navigation and auto-refresh on file changes.
