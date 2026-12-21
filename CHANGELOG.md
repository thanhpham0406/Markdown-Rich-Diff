# Changelog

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
