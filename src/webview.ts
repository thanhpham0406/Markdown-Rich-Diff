import * as crypto from 'crypto';
import { RenderedDiffResult } from './markdownDiff';
import { FileReviewState } from './reviewComments';

export type ViewMode = 'inline' | 'side-by-side';
export type PreviewTheme = 'auto' | 'github' | 'paper';

export interface WebviewRenderOptions {
  fileName: string;
  relativePath: string;
  baseRefLabel: string;
  isNewFile: boolean;
  isGitRepo: boolean;
  warning?: string;
  mode: ViewMode;
  previewTheme: PreviewTheme;
  onlyChanges: boolean;
  tocOpen: boolean;
  reviewOpen?: boolean;
  cspSource: string;
  mermaidScriptUri?: string;
  katexCssUri?: string;
  baseMarkdown?: string;
  currentMarkdown?: string;
  reviewState?: FileReviewState;
  diff: RenderedDiffResult;
}

const ICONS = {
  toc: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>',
  edit: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
  comment: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  sparkle: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z"/></svg>',
  copy: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  branch: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/></svg>',
  chevronDown: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
  filter: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>',
  inline: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="13" x2="16" y2="13"/></svg>',
  columns: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="12" y1="4" x2="12" y2="20"/></svg>',
  up: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>',
  down: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>',
  refresh: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
  close: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
};

const SLASH_SUGGESTIONS = [
  { cmd: '/h1', label: 'Heading 1', desc: '# Title', snippet: '# ' },
  { cmd: '/h2', label: 'Heading 2', desc: '## Section', snippet: '## ' },
  { cmd: '/h3', label: 'Heading 3', desc: '### Subsection', snippet: '### ' },
  { cmd: '/alert-note', label: 'Note Alert', desc: '> [!NOTE]', snippet: '> [!NOTE]\n> ' },
  { cmd: '/alert-tip', label: 'Tip Alert', desc: '> [!TIP]', snippet: '> [!TIP]\n> ' },
  { cmd: '/alert-warning', label: 'Warning Alert', desc: '> [!WARNING]', snippet: '> [!WARNING]\n> ' },
  { cmd: '/table', label: 'Table', desc: '2-column GFM table', snippet: '| Column A | Column B |\n| --- | --- |\n| Value 1 | Value 2 |' },
  { cmd: '/checklist', label: 'Checklist', desc: '- [ ] Task', snippet: '- [ ] Task 1\n- [ ] Task 2' },
  { cmd: '/code', label: 'Code Block', desc: 'Fenced code block', snippet: '```ts\n\n```' },
  { cmd: '/mermaid', label: 'Mermaid Diagram', desc: 'flowchart LR', snippet: '```mermaid\nflowchart LR\n  A[Start] --> B[End]\n```' },
  { cmd: '/math', label: 'Math Formula', desc: '$$ ... $$', snippet: '$$\nE = mc^2\n$$' },
  { cmd: '/html-center', label: 'HTML Centered Block', desc: '<p align="center">', snippet: '<p align="center">\n  Centered content\n</p>' },
  { cmd: '/image', label: 'Insert / Replace Image', desc: 'Pick image file...', action: 'pickImage' },
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildSideBySideHtml(diff: RenderedDiffResult, baseRefLabel: string): string {
  const rows = diff.sideBySideRows
    .map((row) => {
      const changeAttr =
        row.changeIndex !== undefined ? ` data-change-idx="${row.changeIndex}"` : '';
      const sectionHasChanges =
        row.sectionIndex !== undefined ? (diff.toc[row.sectionIndex]?.hasChanges ?? false) : false;
      const filterClass =
        row.kind === 'equal'
          ? row.isHeading && sectionHasChanges
            ? ' diff-heading-ctx'
            : ' diff-equal'
          : '';
      const isCardRow =
        row.leftHtml.includes('mermaid-card') ||
        row.rightHtml.includes('mermaid-card') ||
        row.leftHtml.includes('md-frontmatter') ||
        row.rightHtml.includes('md-frontmatter');
      const cardClass = isCardRow ? ' sbs-card-row' : '';
      const rowClass = `sbs-row sbs-${row.kind}${filterClass}${cardClass} reviewable-block`;
      const leftClass = `sbs-cell sbs-left${row.kind === 'removed' || row.kind === 'modified' ? ' sbs-del' : ''}${!row.leftHtml ? ' sbs-empty' : ''}`;
      const isRightEditable =
        row.newSrcStart !== undefined && row.newSrcEnd !== undefined && Boolean(row.rightHtml);
      const rightClass = `sbs-cell sbs-right${row.kind === 'added' || row.kind === 'modified' ? ' sbs-ins' : ''}${!row.rightHtml ? ' sbs-empty' : ''}${isRightEditable ? ' editable-block' : ''}`;
      const rightSrcAttrs = isRightEditable
        ? ` data-src-start="${row.newSrcStart}" data-src-end="${row.newSrcEnd}"`
        : '';
      const rowOldAttrs =
        row.oldSrcStart !== undefined && row.oldSrcEnd !== undefined
          ? ` data-old-start="${row.oldSrcStart}" data-old-end="${row.oldSrcEnd}"`
          : '';
      const rowNewAttrs =
        row.newSrcStart !== undefined && row.newSrcEnd !== undefined
          ? ` data-src-start="${row.newSrcStart}" data-src-end="${row.newSrcEnd}"`
          : '';
      const rowMetaAttrs =
        ` data-diff-kind="${row.kind}"` +
        (row.blockTag ? ` data-block-tag="${escapeHtml(row.blockTag)}"` : '') +
        (row.headingText ? ` data-heading="${escapeHtml(row.headingText)}"` : '');
      return `<div class="${rowClass}"${changeAttr}${rowNewAttrs}${rowOldAttrs}${rowMetaAttrs}>
        <div class="${leftClass}">${row.leftHtml}</div>
        <div class="${rightClass}"${rightSrcAttrs}>${row.rightHtml}</div>
      </div>`;
    })
    .join('\n');

  return `<div class="sbs-header">
    <div class="sbs-col-title"><span class="dot dot-del"></span>${escapeHtml(baseRefLabel)} <span class="muted">Old</span></div>
    <div class="sbs-col-title"><span class="dot dot-ins"></span>Working Tree <span class="muted">New</span></div>
  </div>
  <div class="sbs-body">${rows}</div>`;
}

function buildTocHtml(diff: RenderedDiffResult): string {
  if (diff.toc.length === 0) {
    return '<div class="toc-empty">No headings</div>';
  }
  return diff.toc
    .map((item) => {
      const dot = item.hasChanges
        ? '<span class="toc-dot" title="Section has changes"></span>'
        : '<span class="toc-dot-placeholder"></span>';
      return `<a class="toc-item toc-l${item.level}${item.hasChanges ? ' toc-changed' : ''}" href="#${item.id}" data-toc-id="${item.id}">${dot}<span class="toc-text">${escapeHtml(item.text)}</span></a>`;
    })
    .join('\n');
}

export function buildWebviewHtml(options: WebviewRenderOptions): string {
  const nonce = crypto.randomBytes(16).toString('base64');
  const {
    fileName,
    relativePath,
    baseRefLabel,
    isNewFile,
    isGitRepo,
    warning,
    mode,
    previewTheme,
    onlyChanges,
    tocOpen,
    reviewOpen = false,
    cspSource,
    mermaidScriptUri,
    katexCssUri,
    baseMarkdown = '',
    currentMarkdown = '',
    reviewState = { comments: [], generalNote: '' },
    diff,
  } = options;
  const baseMarkdownB64 = Buffer.from(baseMarkdown.replace(/\r\n/g, '\n'), 'utf8').toString(
    'base64'
  );
  const currentMarkdownB64 = Buffer.from(currentMarkdown.replace(/\r\n/g, '\n'), 'utf8').toString(
    'base64'
  );
  const unresolvedReviewCount = reviewState.comments.filter((c) => !c.resolved).length;
  const initialReviewStateJson = JSON.stringify(reviewState).replace(/</g, '\\u003c');

  const badgeText = !isGitRepo
    ? 'Not a Git repo'
    : isNewFile
      ? `New · ${diff.stats.changes}`
      : diff.hasChanges
        ? `${diff.stats.changes} change${diff.stats.changes === 1 ? '' : 's'}`
        : 'Clean';

  const badgeClass = !isGitRepo
    ? 'badge badge-warn'
    : diff.hasChanges
      ? 'badge badge-changed'
      : 'badge badge-clean';

  const bannerHtml = warning
    ? `<div class="banner banner-warn">${escapeHtml(warning)}</div>`
    : !diff.hasChanges
      ? `<div class="banner banner-info">File matches ${escapeHtml(baseRefLabel)}. No differences found.</div>`
      : '';

  const sideBySideHtml = buildSideBySideHtml(diff, baseRefLabel);
  const tocHtml = buildTocHtml(diff);
  const mermaidTag =
    diff.hasMermaid && mermaidScriptUri
      ? `<script nonce="${nonce}" src="${mermaidScriptUri}"></script>`
      : '';
  const katexLinkTag = katexCssUri ? `<link rel="stylesheet" href="${katexCssUri}" />` : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${cspSource} https: data:; style-src 'unsafe-inline' ${cspSource}; font-src ${cspSource}; script-src 'nonce-${nonce}' ${cspSource};" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Diff: ${escapeHtml(fileName)}</title>
  ${katexLinkTag}
  <style>
    :root {
      --ins-bg: rgba(46, 160, 67, 0.24);
      --ins-line-bg: rgba(46, 160, 67, 0.08);
      --ins-border: #3fb950;
      --del-bg: rgba(248, 81, 73, 0.24);
      --del-line-bg: rgba(248, 81, 73, 0.08);
      --del-border: #f85149;
      --mod-border: #d29922;
      --border-subtle: rgba(128, 128, 128, 0.16);
      --border-strong: rgba(128, 128, 128, 0.28);
      --surface-1: var(--vscode-editorWidget-background, rgba(128, 128, 128, 0.06));
      --surface-2: rgba(128, 128, 128, 0.12);
      --surface-hover: rgba(128, 128, 128, 0.18);
      --code-bg: var(--vscode-textCodeBlock-background, rgba(128, 128, 128, 0.11));
      --active-outline: var(--vscode-focusBorder, #007fd4);
      --accent-bg: var(--vscode-button-background, #0e639c);
      --accent-fg: var(--vscode-button-foreground, #ffffff);
      --toolbar-h: 44px;
    }

    body.vscode-light {
      --ins-bg: rgba(46, 160, 67, 0.22);
      --ins-line-bg: rgba(46, 160, 67, 0.09);
      --del-bg: rgba(248, 81, 73, 0.2);
      --del-line-bg: rgba(248, 81, 73, 0.08);
      --border-subtle: rgba(0, 0, 0, 0.1);
      --border-strong: rgba(0, 0, 0, 0.18);
      --surface-2: rgba(0, 0, 0, 0.06);
      --surface-hover: rgba(0, 0, 0, 0.1);
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      padding: 0;
      font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
      font-size: var(--vscode-font-size, 14px);
      line-height: 1.65;
      color: var(--vscode-editor-foreground);
      background: var(--vscode-editor-background);
      -webkit-font-smoothing: antialiased;
    }

    /* Toolbar */
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 100;
      min-height: var(--toolbar-h);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 14px;
      background: var(--vscode-editor-background);
      border-bottom: 1px solid var(--border-subtle);
      backdrop-filter: blur(8px);
    }

    .toolbar-left,
    .toolbar-right {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .toolbar-sep {
      width: 1px;
      height: 16px;
      background: var(--border-subtle);
      margin: 0 2px;
    }

    .file-path {
      font-weight: 600;
      font-size: 13px;
      letter-spacing: -0.01em;
      opacity: 0.92;
    }

    .badge {
      font-size: 11px;
      padding: 2px 8px;
      border-radius: 999px;
      font-weight: 600;
      letter-spacing: 0.01em;
    }

    .badge-changed {
      background: rgba(210, 153, 34, 0.16);
      color: #e3b341;
    }

    body.vscode-light .badge-changed {
      color: #9a6700;
    }

    .badge-clean {
      background: rgba(46, 160, 67, 0.16);
      color: #3fb950;
    }

    body.vscode-light .badge-clean {
      color: #1a7f37;
    }

    .badge-warn {
      background: rgba(248, 81, 73, 0.16);
      color: #f85149;
    }

    /* Ghost & Icon buttons */
    button {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: transparent;
      color: var(--vscode-editor-foreground);
      border: 1px solid transparent;
      border-radius: 6px;
      padding: 4px 8px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      opacity: 0.85;
      transition: background 0.12s ease, opacity 0.12s ease, color 0.12s ease;
    }

    button:hover:not(:disabled) {
      background: var(--surface-hover);
      opacity: 1;
    }

    button.active {
      background: var(--surface-2);
      color: var(--vscode-editor-foreground);
      opacity: 1;
      border-color: var(--border-subtle);
    }

    button:disabled {
      opacity: 0.3;
      cursor: default;
    }

    .icon-only {
      padding: 5px 6px;
    }

    .ref-btn {
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 11.5px;
      background: var(--surface-2);
      padding: 3px 8px;
      opacity: 0.92;
    }

    /* Segmented control */
    .segmented {
      display: inline-flex;
      align-items: center;
      background: var(--surface-2);
      padding: 2px;
      border-radius: 7px;
      gap: 2px;
    }

    .segmented button {
      border: none;
      border-radius: 5px;
      padding: 3px 9px;
      font-size: 11.5px;
      opacity: 0.72;
    }

    .segmented button:hover:not(.active) {
      background: rgba(128, 128, 128, 0.14);
      opacity: 0.95;
    }

    .segmented button.active {
      background: var(--accent-bg);
      color: var(--accent-fg);
      opacity: 1;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
    }

    .nav-counter {
      font-size: 11.5px;
      font-variant-numeric: tabular-nums;
      min-width: 36px;
      text-align: center;
      opacity: 0.7;
    }

    .banner {
      padding: 8px 16px;
      font-size: 12.5px;
      border-bottom: 1px solid var(--border-subtle);
    }

    .banner-info {
      background: rgba(56, 139, 253, 0.08);
    }

    .banner-warn {
      background: rgba(248, 81, 73, 0.1);
    }

    .dot {
      display: inline-block;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .dot-del { background: var(--del-border); }
    .dot-ins { background: var(--ins-border); }

    .muted {
      opacity: 0.55;
      font-weight: 400;
    }

    /* Workspace & TOC sidebar */
    .workspace {
      display: flex;
      min-height: calc(100vh - var(--toolbar-h));
    }

    .toc-sidebar {
      width: 236px;
      flex-shrink: 0;
      border-right: 1px solid var(--border-subtle);
      padding: 14px 10px;
      position: sticky;
      top: var(--toolbar-h);
      max-height: calc(100vh - var(--toolbar-h));
      overflow-y: auto;
    }

    .toc-title {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      opacity: 0.55;
      font-weight: 600;
      margin-bottom: 8px;
      padding: 0 8px;
    }

    .toc-empty {
      font-size: 12px;
      opacity: 0.5;
      padding: 4px 8px;
    }

    .toc-item {
      display: flex;
      align-items: center;
      gap: 7px;
      padding: 4px 8px;
      border-radius: 5px;
      color: var(--vscode-editor-foreground);
      text-decoration: none;
      font-size: 12.5px;
      line-height: 1.45;
      opacity: 0.72;
      transition: background 0.1s ease, opacity 0.1s ease;
    }

    .toc-item:hover {
      background: var(--surface-hover);
      opacity: 1;
    }

    .toc-item.toc-changed {
      font-weight: 600;
      opacity: 0.96;
    }

    .toc-l2 { padding-left: 16px; }
    .toc-l3 { padding-left: 26px; }
    .toc-l4 { padding-left: 36px; }

    .toc-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--mod-border);
      flex-shrink: 0;
    }

    .toc-dot-placeholder {
      width: 6px;
      flex-shrink: 0;
    }

    .toc-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .content {
      flex: 1;
      min-width: 0;
      padding: 0 24px 72px;
    }

    .inline-view {
      max-width: 880px;
      margin: 20px auto 0;
    }

    .hidden {
      display: none !important;
    }

    .only-changes .diff-equal {
      display: none !important;
    }

    /* Markdown typography */
    .markdown-body {
      font-size: 15px;
      line-height: 1.72;
    }

    .markdown-body h1,
    .markdown-body h2,
    .markdown-body h3,
    .markdown-body h4 {
      margin-top: 1.55em;
      margin-bottom: 0.55em;
      line-height: 1.3;
      letter-spacing: -0.018em;
      font-weight: 650;
      scroll-margin-top: 84px;
    }

    .markdown-body h1 {
      font-size: 1.85em;
      padding-bottom: 0.32em;
      border-bottom: 1px solid var(--border-subtle);
    }

    .markdown-body h2 {
      font-size: 1.4em;
      padding-bottom: 0.22em;
      border-bottom: 1px solid var(--border-subtle);
    }

    .markdown-body h3 {
      font-size: 1.15em;
    }

    .markdown-body p {
      margin: 0.78em 0;
    }

    .markdown-body a {
      color: var(--vscode-textLink-foreground, #38bdf8);
      text-decoration: none;
    }

    .markdown-body a:hover {
      text-decoration: underline;
    }

    .markdown-body ul,
    .markdown-body ol {
      padding-left: 1.6em;
      margin: 0.65em 0;
    }

    .markdown-body li {
      margin: 0.32em 0;
    }

    .task-checkbox {
      margin-right: 6px;
      vertical-align: middle;
      accent-color: var(--ins-border);
    }

    .markdown-body img {
      max-width: 100%;
      height: auto;
      border-radius: 6px;
      cursor: zoom-in;
    }

    .markdown-body a img {
      border-radius: 3px;
      vertical-align: middle;
      cursor: pointer;
    }

    .markdown-body blockquote {
      margin: 0.9em 0;
      padding: 6px 16px;
      border-left: 3.5px solid var(--border-strong);
      opacity: 0.88;
    }

    .markdown-body kbd {
      display: inline-block;
      padding: 2px 6px;
      font-size: 0.82em;
      font-family: var(--vscode-editor-font-family, monospace);
      line-height: 1.2;
      border: 1px solid var(--border-strong);
      border-bottom-width: 2px;
      border-radius: 5px;
      background: var(--surface-2);
    }

    .markdown-body code {
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 0.87em;
      background: var(--code-bg);
      padding: 2px 5.5px;
      border-radius: 4px;
    }

    .markdown-body pre {
      position: relative;
      background: var(--code-bg);
      padding: 14px 16px;
      border-radius: 8px;
      overflow-x: auto;
      line-height: 1.58;
      border: 1px solid var(--border-subtle);
    }

    .markdown-body pre[data-lang]::before {
      content: attr(data-lang);
      position: absolute;
      top: 6px;
      right: 10px;
      font-family: var(--vscode-font-family, sans-serif);
      font-size: 10.5px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      opacity: 0.45;
      pointer-events: none;
    }

    .markdown-body pre code {
      background: transparent;
      padding: 0;
    }

    .markdown-body table {
      border-collapse: collapse;
      width: 100%;
      margin: 1.1em 0;
      font-size: 0.93em;
    }

    .markdown-body th,
    .markdown-body td {
      border: none;
      border-bottom: 1px solid var(--border-subtle);
      padding: 8px 12px;
      text-align: left;
      vertical-align: top;
    }

    .markdown-body th {
      background: var(--surface-1);
      border-bottom: 2px solid var(--border-strong);
      font-weight: 600;
      font-size: 0.88em;
      letter-spacing: 0.01em;
    }

    .markdown-body tbody tr:hover {
      background: var(--surface-1);
    }

    .markdown-body hr {
      border: none;
      border-top: 1px solid var(--border-subtle);
      margin: 1.8em 0;
    }

    /* GitHub Alerts */
    .md-alert {
      margin: 1em 0;
      padding: 11px 15px;
      border-left: 3.5px solid var(--border-strong);
      border-radius: 0 7px 7px 0;
      background: var(--surface-1);
    }

    .md-alert-title {
      display: flex;
      align-items: center;
      gap: 7px;
      font-weight: 650;
      font-size: 0.92em;
      margin-bottom: 4px;
    }

    .md-alert-icon {
      display: inline-flex;
      align-items: center;
    }

    .md-alert-body > :first-child { margin-top: 0; }
    .md-alert-body > :last-child { margin-bottom: 0; }

    .md-alert-note { border-left-color: #38bdf8; background: rgba(56, 189, 248, 0.07); }
    .md-alert-note .md-alert-title { color: #38bdf8; }
    .md-alert-tip { border-left-color: #3fb950; background: rgba(63, 185, 80, 0.07); }
    .md-alert-tip .md-alert-title { color: #3fb950; }
    .md-alert-important { border-left-color: #a371f7; background: rgba(163, 113, 247, 0.08); }
    .md-alert-important .md-alert-title { color: #a371f7; }
    .md-alert-warning { border-left-color: #d29922; background: rgba(210, 153, 34, 0.08); }
    .md-alert-warning .md-alert-title { color: #e3b341; }
    .md-alert-caution { border-left-color: #f85149; background: rgba(248, 81, 73, 0.08); }
    .md-alert-caution .md-alert-title { color: #f85149; }

    body.vscode-light .md-alert-note .md-alert-title,
    body[data-preview-theme="paper"] .md-alert-note .md-alert-title { color: #0969da; }
    body.vscode-light .md-alert-tip .md-alert-title,
    body[data-preview-theme="paper"] .md-alert-tip .md-alert-title { color: #1a7f37; }
    body.vscode-light .md-alert-important .md-alert-title,
    body[data-preview-theme="paper"] .md-alert-important .md-alert-title { color: #8250df; }
    body.vscode-light .md-alert-warning .md-alert-title,
    body[data-preview-theme="paper"] .md-alert-warning .md-alert-title { color: #9a6700; }
    body.vscode-light .md-alert-caution .md-alert-title,
    body[data-preview-theme="paper"] .md-alert-caution .md-alert-title { color: #cf222e; }

    /* KaTeX Math */
    .md-math-block {
      margin: 1.1em 0;
      padding: 8px 0;
      overflow-x: auto;
      text-align: center;
    }

    .md-math-inline {
      font-size: 1.02em;
    }

    /* Preview Theme: GitHub (Authentic GitHub Dark / Light Markdown) */
    body[data-preview-theme="github"] .content {
      background: #0d1117;
      color: #e6edf3;
      --border: #30363d;
      --border-subtle: #30363d;
      --border-strong: #484f58;
      --surface-1: #161b22;
      --surface-2: #21262d;
      --surface-subtle: #161b22;
      --surface-hover: #21262d;
      --code-bg: #161b22;
      --muted: #8b949e;
      --ins-bg: rgba(46, 160, 67, 0.28);
      --ins-line-bg: rgba(46, 160, 67, 0.14);
      --ins-border: #3fb950;
      --del-bg: rgba(248, 81, 73, 0.28);
      --del-line-bg: rgba(248, 81, 73, 0.14);
      --del-border: #f85149;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif;
    }

    body.vscode-light[data-preview-theme="github"] .content {
      background: #ffffff;
      color: #1f2328;
      --border: #d0d7de;
      --border-subtle: #d0d7de;
      --border-strong: #afb8c1;
      --surface-1: #f6f8fa;
      --surface-2: #eaeef2;
      --surface-subtle: #f6f8fa;
      --surface-hover: #eaeef2;
      --code-bg: #f6f8fa;
      --muted: #656d76;
      --ins-bg: rgba(46, 160, 67, 0.22);
      --ins-line-bg: rgba(46, 160, 67, 0.1);
      --ins-border: #1a7f37;
      --del-bg: rgba(248, 81, 73, 0.2);
      --del-line-bg: rgba(248, 81, 73, 0.09);
      --del-border: #cf222e;
    }

    body[data-preview-theme="github"] .markdown-body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif;
      font-size: 15px;
      line-height: 1.6;
    }

    body[data-preview-theme="github"] .markdown-body h1,
    body[data-preview-theme="github"] .markdown-body h2 {
      padding-bottom: 0.3em;
      border-bottom: 1px solid var(--border-subtle);
      font-weight: 600;
    }

    body[data-preview-theme="github"] .markdown-body a {
      color: #58a6ff;
    }

    body.vscode-light[data-preview-theme="github"] .markdown-body a {
      color: #0969da;
    }

    body[data-preview-theme="github"] .markdown-body blockquote {
      border-left: 0.25em solid var(--border-subtle);
      color: var(--muted);
      background: transparent;
      padding: 0 1em;
    }

    body[data-preview-theme="github"] .markdown-body code {
      background: rgba(110, 118, 129, 0.34);
      color: #e6edf3;
      border-radius: 6px;
      padding: 0.18em 0.42em;
    }

    body.vscode-light[data-preview-theme="github"] .markdown-body code {
      background: rgba(175, 184, 193, 0.24);
      color: #1f2328;
    }

    body[data-preview-theme="github"] .markdown-body pre {
      background: #161b22;
      border: 1px solid #30363d;
      border-radius: 6px;
    }

    body.vscode-light[data-preview-theme="github"] .markdown-body pre {
      background: #f6f8fa;
      border: 1px solid #d0d7de;
    }

    body[data-preview-theme="github"] .markdown-body pre code {
      background: transparent;
      padding: 0;
    }

    body[data-preview-theme="github"] .markdown-body th {
      background: var(--surface-1);
      border: 1px solid var(--border-subtle);
      font-weight: 600;
    }

    body[data-preview-theme="github"] .markdown-body td {
      border: 1px solid var(--border-subtle);
    }

    body[data-preview-theme="github"] .markdown-body tbody tr:nth-child(2n) {
      background: var(--surface-1);
    }

    body[data-preview-theme="github"] .sbs-header {
      background: #161b22;
      border-bottom: 1px solid #30363d;
    }

    body.vscode-light[data-preview-theme="github"] .sbs-header {
      background: #f6f8fa;
      border-bottom: 1px solid #d0d7de;
    }

    body[data-preview-theme="github"] .mermaid-visual {
      background: #0d1117;
    }

    body.vscode-light[data-preview-theme="github"] .mermaid-visual {
      background: #ffffff;
    }

    /* Preview Theme: Paper (Editorial / Newsprint — always crisp light ink on warm paper) */
    body[data-preview-theme="paper"] .content {
      background: #f8f6f1;
      color: #1f2328;
      --border: rgba(31, 35, 40, 0.14);
      --border-subtle: rgba(31, 35, 40, 0.14);
      --border-strong: rgba(31, 35, 40, 0.26);
      --surface-1: #f1eee7;
      --surface-2: #e8e4da;
      --surface-subtle: #f1eee7;
      --surface-hover: #e2ddd2;
      --code-bg: #efece4;
      --muted: #57606a;
      --ins-bg: rgba(34, 153, 84, 0.22);
      --ins-line-bg: rgba(34, 153, 84, 0.11);
      --ins-border: #1a7f37;
      --del-bg: rgba(217, 56, 58, 0.2);
      --del-line-bg: rgba(217, 56, 58, 0.09);
      --del-border: #cf222e;
    }

    body[data-preview-theme="paper"] .markdown-body {
      font-family: Georgia, "Iowan Old Style", "Palatino Linotype", Cambria, "Times New Roman", serif;
      font-size: 15.5px;
      line-height: 1.8;
      color: #1f2328;
    }

    body[data-preview-theme="paper"] .markdown-body h1,
    body[data-preview-theme="paper"] .markdown-body h2,
    body[data-preview-theme="paper"] .markdown-body h3,
    body[data-preview-theme="paper"] .markdown-body h4 {
      font-family: Georgia, "Iowan Old Style", "Palatino Linotype", Cambria, "Times New Roman", serif;
      font-weight: 600;
      color: #111315;
    }

    body[data-preview-theme="paper"] .markdown-body a {
      color: #0969da;
    }

    body[data-preview-theme="paper"] .markdown-body blockquote {
      color: #4b5563;
      border-left-color: #c7bfb0;
      background: rgba(31, 35, 40, 0.03);
    }

    body[data-preview-theme="paper"] .markdown-body code {
      color: #24292f !important;
      background: #ebe6da;
      border: 1px solid rgba(31, 35, 40, 0.09);
    }

    body[data-preview-theme="paper"] .markdown-body pre {
      background: #f1eee6;
      border: 1px solid #dcd6c8;
      color: #24292f;
    }

    body[data-preview-theme="paper"] .markdown-body pre code {
      color: #24292f !important;
      background: transparent;
      border: none;
    }

    body[data-preview-theme="paper"] .markdown-body ins,
    body[data-preview-theme="paper"] .markdown-body ins code {
      color: #11451e !important;
    }

    body[data-preview-theme="paper"] .markdown-body del,
    body[data-preview-theme="paper"] .markdown-body del code {
      color: #8c1d18 !important;
    }

    body[data-preview-theme="paper"] .sbs-header {
      background: #f2efe8;
      color: #1f2328;
    }

    body[data-preview-theme="paper"] .mermaid-card,
    body[data-preview-theme="paper"] .md-frontmatter {
      background: #f3f0e8;
      border-color: #dcd6c8;
      color: #1f2328;
    }

    body[data-preview-theme="paper"] .mermaid-card-bar,
    body[data-preview-theme="paper"] .md-frontmatter summary {
      background: #e9e4d9;
      border-color: #dcd6c8;
      color: #1f2328;
      opacity: 1;
    }

    body[data-preview-theme="paper"] .mermaid-label,
    body[data-preview-theme="paper"] .mermaid-pane-title,
    body[data-preview-theme="paper"] .fm-key,
    body[data-preview-theme="paper"] .fm-val {
      color: #2c323a;
      opacity: 0.9;
    }

    body[data-preview-theme="paper"] .mermaid-visual {
      background: #fdfcf9;
    }

    body[data-preview-theme="paper"] .mermaid-pane {
      background: #f8f6f1;
      border-color: #dcd6c8;
    }

    body[data-preview-theme="paper"] .mermaid-card button,
    body[data-preview-theme="paper"] .add-block-btn {
      color: #24292f;
      background: #f8f6f1;
      border-color: #cfc8b8;
    }

    body[data-preview-theme="paper"] .mermaid-card button.active {
      background: #1f2328;
      color: #ffffff;
      border-color: #1f2328;
    }

    body[data-preview-theme="paper"] .mermaid-source pre,
    body[data-preview-theme="paper"] .mermaid-source code {
      color: #24292f !important;
      background: #f5f2ea;
    }

    body[data-preview-theme="paper"] .block-actions,
    body[data-preview-theme="paper"] .pr-comment-card,
    body[data-preview-theme="paper"] .pr-comment-composer {
      background: #fdfcf9;
      color: #1f2328;
      border-color: #cfc8b8;
    }

    body[data-preview-theme="paper"] .block-action-btn,
    body[data-preview-theme="paper"] .pr-mini-btn {
      color: #24292f;
    }

    body[data-preview-theme="paper"] .pr-comment-header {
      background: #efece4;
      color: #4b5563;
      border-bottom-color: #dcd6c8;
    }

    body[data-preview-theme="paper"] .ai-explain-card {
      background: #f6f3ff;
      color: #1f2328;
      border-color: rgba(124, 58, 237, 0.35);
    }

    /* Toolbar theme select */
    .theme-select {
      appearance: none;
      -webkit-appearance: none;
      background: var(--surface-2);
      color: inherit;
      border: 1px solid var(--border-subtle);
      border-radius: 6px;
      font-size: 12px;
      font-family: inherit;
      padding: 4px 22px 4px 8px;
      cursor: pointer;
      height: 26px;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='10' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E");
      background-repeat: no-repeat;
      background-position: right 6px center;
    }

    .theme-select:hover {
      background-color: var(--surface-hover);
    }

    /* Direct inline block editing & styling suggestions */
    .editable-block {
      position: relative;
      border-radius: 6px;
      transition: box-shadow 0.14s ease, background-color 0.14s ease;
    }

    body.edit-mode .editable-block {
      outline: 1px dashed rgba(56, 189, 248, 0.32);
      outline-offset: 2px;
      cursor: text;
    }

    .editable-block:hover {
      box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.28);
    }

    body.edit-mode .editable-block:hover {
      outline: 1.5px solid rgba(56, 189, 248, 0.72);
    }

    .reviewable-block {
      position: relative;
    }

    .block-actions {
      position: absolute;
      top: 5px;
      right: 6px;
      z-index: 14;
      display: inline-flex;
      align-items: center;
      gap: 3px;
      padding: 2px;
      background: var(--vscode-editor-background);
      border: 1px solid var(--border-strong);
      border-radius: 6px;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.24);
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.12s ease;
    }

    .reviewable-block:hover > .block-actions,
    .reviewable-block:focus-within > .block-actions,
    body.edit-mode .reviewable-block > .block-actions {
      opacity: 0.96;
      pointer-events: auto;
    }

    .block-action-btn {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 7px;
      font-size: 11px;
      font-weight: 600;
      font-family: var(--vscode-font-family, sans-serif);
      line-height: 1.4;
      color: var(--vscode-editor-foreground);
      background: transparent;
      border: 1px solid transparent;
      border-radius: 4px;
      cursor: pointer;
      transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease;
    }

    .block-action-btn:hover {
      background: var(--surface-hover);
      border-color: var(--border);
    }

    .block-action-btn.explain-btn {
      color: #a78bfa;
    }

    .block-action-btn.explain-btn:hover {
      background: rgba(167, 139, 250, 0.14);
      border-color: rgba(167, 139, 250, 0.45);
    }

    .block-action-btn.comment-btn.has-comments {
      color: #38bdf8;
    }

    /* Insert-between-blocks hover divider */
    .block-insert-zone {
      position: relative;
      height: 12px;
      margin: -4px 0;
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 9;
      opacity: 0;
      transition: opacity 0.14s ease;
    }

    .block-insert-zone::before {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      top: 50%;
      height: 1.5px;
      background: rgba(56, 189, 248, 0.55);
      transform: translateY(-50%);
      pointer-events: none;
    }

    .block-insert-zone:hover,
    .block-insert-zone:focus-within {
      opacity: 1;
    }

    body.edit-mode .block-insert-zone {
      opacity: 0.42;
    }

    body.edit-mode .block-insert-zone:hover {
      opacity: 1;
    }

    body.only-changes .diff-equal + .block-insert-zone {
      display: none;
    }

    .block-insert-btn {
      position: relative;
      z-index: 1;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 1px 9px;
      font-size: 11px;
      font-weight: 600;
      font-family: var(--vscode-font-family, sans-serif);
      line-height: 1.45;
      color: #38bdf8;
      background: var(--vscode-editor-background);
      border: 1px solid rgba(56, 189, 248, 0.65);
      border-radius: 999px;
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.18);
      cursor: pointer;
      transition: background 0.12s ease, color 0.12s ease, transform 0.12s ease;
    }

    .block-insert-btn:hover {
      background: rgba(56, 189, 248, 0.16);
      transform: scale(1.03);
    }

    .sbs-body > .block-insert-zone {
      height: 14px;
      margin: -6px 10px;
    }

    .review-count-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 17px;
      height: 17px;
      padding: 0 5px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      background: rgba(56, 189, 248, 0.22);
      color: #38bdf8;
      line-height: 1;
    }

    .review-count-badge.empty {
      display: none;
    }

    /* Inline PR-style Comment Stack & Composer */
    .pr-comment-stack,
    .ai-explain-slot {
      grid-column: 1 / -1;
      margin: 8px 0 4px;
      font-family: var(--vscode-font-family, sans-serif);
      font-size: 13px;
      line-height: 1.5;
    }

    .sbs-row > .pr-comment-stack,
    .sbs-row > .ai-explain-slot {
      margin: 6px 10px 8px;
    }

    .pr-comment-card {
      border: 1px solid var(--border-strong);
      border-left: 3px solid #38bdf8;
      border-radius: 7px;
      background: var(--surface-subtle);
      color: var(--vscode-editor-foreground);
      margin-bottom: 6px;
      overflow: hidden;
    }

    .pr-comment-card.resolved {
      opacity: 0.68;
      border-left-color: #22c55e;
    }

    .pr-comment-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 5px 10px;
      background: var(--surface-hover);
      border-bottom: 1px solid var(--border);
      font-size: 11px;
      color: var(--muted);
    }

    .pr-comment-meta {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: 600;
    }

    .pr-pill {
      display: inline-flex;
      align-items: center;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
    }

    .pr-pill-modified { background: rgba(245, 158, 11, 0.18); color: #f59e0b; }
    .pr-pill-added { background: rgba(34, 197, 94, 0.18); color: #22c55e; }
    .pr-pill-removed { background: rgba(239, 68, 68, 0.18); color: #ef4444; }
    .pr-pill-equal { background: rgba(148, 163, 184, 0.18); color: var(--muted); }
    .pr-pill-resolved { background: rgba(34, 197, 94, 0.18); color: #22c55e; }

    .pr-comment-actions {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }

    .pr-mini-btn {
      padding: 2px 6px;
      font-size: 11px;
      font-weight: 500;
      color: var(--muted);
      background: transparent;
      border: 1px solid transparent;
      border-radius: 4px;
      cursor: pointer;
    }

    .pr-mini-btn:hover {
      color: var(--vscode-editor-foreground);
      background: var(--surface-subtle);
      border-color: var(--border);
    }

    .pr-mini-btn.danger:hover {
      color: #ef4444;
      border-color: rgba(239, 68, 68, 0.4);
    }

    .pr-comment-body {
      padding: 8px 11px;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .pr-comment-composer {
      border: 1.5px solid #38bdf8;
      border-radius: 7px;
      background: var(--vscode-editor-background);
      padding: 8px 10px;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
    }

    .pr-comment-textarea {
      width: 100%;
      min-height: 64px;
      resize: vertical;
      padding: 7px 9px;
      font-family: var(--vscode-font-family, sans-serif);
      font-size: 13px;
      line-height: 1.45;
      color: var(--vscode-input-foreground, var(--vscode-editor-foreground));
      background: var(--vscode-input-background, var(--surface-subtle));
      border: 1px solid var(--border-strong);
      border-radius: 5px;
      outline: none;
      box-sizing: border-box;
    }

    .pr-comment-textarea:focus {
      border-color: #38bdf8;
    }

    .pr-composer-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-top: 6px;
    }

    .pr-composer-hint {
      font-size: 11px;
      color: var(--muted);
    }

    .pr-composer-btns {
      display: inline-flex;
      gap: 6px;
    }

    .pr-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 10px;
      font-size: 12px;
      font-weight: 600;
      border-radius: 5px;
      border: 1px solid var(--border-strong);
      background: var(--surface-subtle);
      color: var(--vscode-editor-foreground);
      cursor: pointer;
    }

    .pr-btn:hover {
      background: var(--surface-hover);
    }

    .pr-btn-primary {
      background: var(--vscode-button-background, #0284c7);
      color: var(--vscode-button-foreground, #ffffff);
      border-color: transparent;
    }

    .pr-btn-primary:hover {
      background: var(--vscode-button-hoverBackground, #0369a1);
    }

    /* Inline AI Explain Card */
    .ai-explain-card {
      border: 1px solid rgba(167, 139, 250, 0.45);
      border-left: 3px solid #a78bfa;
      border-radius: 7px;
      background: rgba(167, 139, 250, 0.06);
      color: var(--vscode-editor-foreground);
      overflow: hidden;
    }

    .ai-explain-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 5px 10px;
      background: rgba(167, 139, 250, 0.11);
      border-bottom: 1px solid rgba(167, 139, 250, 0.25);
      font-size: 11px;
      font-weight: 600;
      color: #c4b5fd;
    }

    body[data-preview-theme="paper"] .ai-explain-header,
    body.vscode-light .ai-explain-header {
      color: #6d28d9;
    }

    .ai-explain-title {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    .ai-explain-provider {
      font-weight: 500;
      opacity: 0.8;
    }

    .ai-explain-body {
      padding: 9px 12px;
      font-size: 13px;
      line-height: 1.55;
    }

    .ai-explain-body ul {
      margin: 4px 0;
      padding-left: 18px;
    }

    .ai-explain-body li {
      margin: 3px 0;
    }

    .ai-explain-body p {
      margin: 4px 0;
    }

    .ai-explain-body code {
      padding: 1px 4px;
      border-radius: 3px;
      background: var(--surface-hover);
      font-size: 12px;
    }

    .ai-explain-error {
      color: #f87171;
    }

    .ai-explain-loading {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: var(--muted);
      font-style: italic;
    }

    /* Right PR Review Drawer */
    .review-sidebar {
      width: 310px;
      flex: 0 0 310px;
      border-left: 1px solid var(--border);
      background: var(--vscode-sideBar-background, var(--surface-subtle));
      position: sticky;
      top: var(--toolbar-h);
      height: calc(100vh - var(--toolbar-h));
      display: flex;
      flex-direction: column;
      overflow: hidden;
      font-family: var(--vscode-font-family, sans-serif);
    }

    .review-sidebar.hidden {
      display: none;
    }

    .review-sidebar-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      border-bottom: 1px solid var(--border);
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--muted);
    }

    .review-sidebar-body {
      flex: 1;
      overflow-y: auto;
      padding: 10px 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .review-note-label {
      font-size: 11px;
      font-weight: 600;
      color: var(--muted);
      margin-bottom: 4px;
      display: block;
    }

    .review-list-empty {
      padding: 16px 10px;
      text-align: center;
      font-size: 12px;
      color: var(--muted);
      border: 1px dashed var(--border-strong);
      border-radius: 7px;
      line-height: 1.5;
    }

    .review-drawer-item {
      border: 1px solid var(--border);
      border-left: 3px solid #38bdf8;
      border-radius: 6px;
      background: var(--vscode-editor-background);
      padding: 8px 9px;
      cursor: pointer;
      transition: border-color 0.12s ease, background 0.12s ease;
    }

    .review-drawer-item:hover {
      border-color: var(--border-strong);
      border-left-color: #38bdf8;
      background: var(--surface-hover);
    }

    .review-drawer-item.resolved {
      opacity: 0.62;
      border-left-color: #22c55e;
    }

    .review-drawer-item-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      margin-bottom: 4px;
      font-size: 11px;
      color: var(--muted);
    }

    .review-drawer-item-body {
      font-size: 12.5px;
      line-height: 1.45;
      color: var(--vscode-editor-foreground);
      white-space: pre-wrap;
      word-break: break-word;
    }

    .review-prompt-preview {
      margin-top: 6px;
      padding: 8px;
      max-height: 200px;
      overflow: auto;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 11px;
      line-height: 1.4;
      white-space: pre-wrap;
      background: var(--vscode-editor-background);
      border: 1px solid var(--border-strong);
      border-radius: 6px;
      color: var(--vscode-editor-foreground);
    }

    .review-sidebar-footer {
      padding: 10px 12px;
      border-top: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      gap: 6px;
      background: var(--vscode-sideBar-background, var(--surface-subtle));
    }

    .review-footer-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .review-footer-row .pr-btn-primary {
      flex: 1;
      justify-content: center;
      padding: 6px 10px;
    }

    .block-editor {
      position: relative;
      margin: 8px 0;
      border: 1.5px solid var(--active-outline);
      border-radius: 9px;
      background: var(--vscode-editor-background);
      color: var(--vscode-editor-foreground);
      box-shadow: 0 8px 28px rgba(0, 0, 0, 0.28);
      font-family: var(--vscode-font-family, sans-serif);
      overflow: visible;
    }

    .editor-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 6px 8px;
      background: var(--surface-1);
      border-bottom: 1px solid var(--border-subtle);
      border-radius: 8px 8px 0 0;
    }

    .editor-toolbar-group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px;
    }

    .editor-mode-tabs {
      display: inline-flex;
      align-items: center;
      background: var(--surface-2);
      border-radius: 6px;
      padding: 2px;
      gap: 2px;
      flex-shrink: 0;
    }

    .editor-mode-btn {
      appearance: none;
      border: none !important;
      background: transparent;
      color: inherit;
      font-size: 11px;
      font-weight: 600;
      padding: 3px 8px;
      border-radius: 4px;
      cursor: pointer;
      opacity: 0.72;
    }

    .editor-mode-btn:hover {
      opacity: 1;
    }

    .editor-mode-btn.active {
      background: var(--vscode-editor-background);
      opacity: 1;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.22);
    }

    .editor-body {
      display: grid;
      grid-template-columns: 1fr;
      min-height: 110px;
    }

    .editor-body.mode-split {
      grid-template-columns: 1fr 1fr;
    }

    .editor-source-pane {
      position: relative;
      min-width: 0;
    }

    .editor-body.mode-split .editor-source-pane {
      border-right: 1px solid var(--border-subtle);
    }

    .editor-preview-pane {
      min-width: 0;
      padding: 11px 14px;
      overflow-x: auto;
      background: var(--surface-1);
    }

    .editor-preview-label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      opacity: 0.5;
      margin-bottom: 6px;
      user-select: none;
    }

    .editor-preview-content > :first-child { margin-top: 0; }
    .editor-preview-content > :last-child { margin-bottom: 0; }

    .editor-visual-pane {
      padding: 12px 15px;
      min-height: 100px;
      outline: none;
    }

    .editor-visual-pane:focus {
      box-shadow: inset 0 0 0 1px rgba(56, 189, 248, 0.3);
    }

    .editor-visual-pane > :first-child { margin-top: 0; }
    .editor-visual-pane > :last-child { margin-bottom: 0; }

    .editor-visual-note {
      font-size: 11px;
      padding: 5px 10px;
      background: rgba(210, 153, 34, 0.12);
      border-bottom: 1px solid var(--border-subtle);
      color: #e3b341;
    }

    body.vscode-light .editor-visual-note,
    body[data-preview-theme="paper"] .editor-visual-note {
      color: #9a6700;
    }

    body[data-preview-theme="paper"] .editor-preview-pane,
    body[data-preview-theme="paper"] .editor-visual-pane {
      background: #f8f6f1;
      color: #1f2328;
    }

    .editor-toolbar-sep {
      width: 1px;
      height: 16px;
      background: var(--border-subtle);
      margin: 0 3px;
    }

    .fmt-btn {
      appearance: none;
      background: transparent;
      color: inherit;
      border: 1px solid transparent;
      border-radius: 5px;
      padding: 3px 7px;
      font-size: 11.5px;
      font-weight: 500;
      font-family: inherit;
      cursor: pointer;
      line-height: 1.3;
    }

    .fmt-btn:hover {
      background: var(--surface-hover);
      border-color: var(--border-subtle);
    }

    .fmt-btn-accent {
      background: rgba(56, 189, 248, 0.12);
      border-color: rgba(56, 189, 248, 0.3);
      color: #38bdf8;
    }

    body.vscode-light .fmt-btn-accent,
    body[data-preview-theme="paper"] .fmt-btn-accent {
      color: #0969da;
    }

    .editor-textarea {
      display: block;
      width: 100%;
      min-height: 76px;
      padding: 11px 13px;
      border: none;
      outline: none;
      resize: vertical;
      background: transparent;
      color: inherit;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 13px;
      line-height: 1.6;
      tab-size: 2;
    }

    .editor-footer {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 7px 10px;
      border-top: 1px solid var(--border-subtle);
      background: var(--surface-1);
      border-radius: 0 0 8px 8px;
    }

    .editor-hint {
      font-size: 11px;
      opacity: 0.65;
    }

    .editor-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .editor-btn-save {
      background: var(--accent-bg) !important;
      color: var(--accent-fg) !important;
      border-color: transparent !important;
      font-weight: 600;
    }

    .slash-menu {
      position: absolute;
      left: 12px;
      top: calc(100% + 4px);
      z-index: 250;
      width: 280px;
      max-height: 240px;
      overflow-y: auto;
      background: var(--vscode-editorWidget-background, var(--vscode-editor-background));
      color: var(--vscode-editor-foreground);
      border: 1px solid var(--border-strong);
      border-radius: 8px;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.38);
      padding: 4px;
    }

    .slash-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 9px;
      border-radius: 5px;
      cursor: pointer;
      font-size: 12px;
    }

    .slash-item:hover,
    .slash-item.active {
      background: var(--surface-hover);
    }

    .slash-item-label {
      font-weight: 600;
    }

    .slash-item-desc {
      font-size: 11px;
      opacity: 0.65;
    }

    .add-block-bar {
      display: flex;
      justify-content: center;
      margin: 22px 0 8px;
    }

    .add-block-btn {
      font-size: 12px;
      opacity: 0.72;
      border-style: dashed !important;
      padding: 5px 14px !important;
    }

    .add-block-btn:hover {
      opacity: 1;
    }

    /* Highlight.js tokens */
    .hljs-keyword, .hljs-selector-tag, .hljs-title.function_ { color: #c678dd; }
    .hljs-string, .hljs-attr, .hljs-addition { color: #98c379; }
    .hljs-number, .hljs-literal, .hljs-type { color: #d19a66; }
    .hljs-comment, .hljs-quote { color: #7f848e; font-style: italic; }
    .hljs-variable, .hljs-name, .hljs-deletion { color: #e06c75; }
    .hljs-built_in, .hljs-title { color: #61afef; }
    body.vscode-light .hljs-keyword, body.vscode-light .hljs-selector-tag, body.vscode-light .hljs-title.function_,
    body[data-preview-theme="paper"] .hljs-keyword, body[data-preview-theme="paper"] .hljs-selector-tag, body[data-preview-theme="paper"] .hljs-title.function_ { color: #8250df; }
    body.vscode-light .hljs-string, body.vscode-light .hljs-attr, body.vscode-light .hljs-addition,
    body[data-preview-theme="paper"] .hljs-string, body[data-preview-theme="paper"] .hljs-attr, body[data-preview-theme="paper"] .hljs-addition { color: #116329; }
    body.vscode-light .hljs-number, body.vscode-light .hljs-literal, body.vscode-light .hljs-type,
    body[data-preview-theme="paper"] .hljs-number, body[data-preview-theme="paper"] .hljs-literal, body[data-preview-theme="paper"] .hljs-type { color: #953800; }
    body.vscode-light .hljs-comment, body.vscode-light .hljs-quote,
    body[data-preview-theme="paper"] .hljs-comment, body[data-preview-theme="paper"] .hljs-quote { color: #6e7781; font-style: italic; }
    body.vscode-light .hljs-variable, body.vscode-light .hljs-name, body.vscode-light .hljs-deletion,
    body[data-preview-theme="paper"] .hljs-variable, body[data-preview-theme="paper"] .hljs-name, body[data-preview-theme="paper"] .hljs-deletion { color: #cf222e; }
    body.vscode-light .hljs-built_in, body.vscode-light .hljs-title,
    body[data-preview-theme="paper"] .hljs-built_in, body[data-preview-theme="paper"] .hljs-title { color: #0550ae; }

    /* Frontmatter key-value card */
    .md-frontmatter {
      border: 1px solid var(--border-subtle);
      border-radius: 8px;
      overflow: hidden;
      margin-bottom: 14px;
      background: var(--surface-1);
    }

    .md-frontmatter.fm-changed {
      border-left: 3px solid var(--mod-border);
    }

    .md-frontmatter summary {
      cursor: pointer;
      font-size: 11.5px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      opacity: 0.72;
      padding: 7px 12px;
      background: var(--surface-2);
      user-select: none;
    }

    .fm-table {
      width: 100%;
      border-collapse: collapse;
      margin: 0 !important;
      font-size: 12.5px !important;
    }

    .fm-table td {
      border: none !important;
      border-top: 1px solid var(--border-subtle) !important;
      padding: 5px 12px !important;
    }

    .fm-key {
      width: 120px;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
      opacity: 0.6;
      white-space: nowrap;
    }

    .fm-val {
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
    }

    .fm-row-del { background: var(--del-line-bg); }
    .fm-row-ins { background: var(--ins-line-bg); }

    .md-fm-code {
      margin: 0 !important;
      padding: 8px 12px !important;
      border: none !important;
      background: transparent !important;
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
      white-space: pre-wrap;
    }

    /* Mermaid flat card */
    .mermaid-card {
      border: 1px solid var(--border-subtle);
      border-radius: 8px;
      overflow: hidden;
      margin: 8px 0;
      background: var(--surface-1);
    }

    .mermaid-card-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
      padding: 6px 10px;
      background: var(--surface-2);
      border-bottom: 1px solid var(--border-subtle);
      font-size: 12px;
    }

    .mermaid-label {
      font-weight: 600;
      font-size: 11.5px;
      opacity: 0.8;
      letter-spacing: 0.01em;
    }

    .mermaid-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .mermaid-mode-group button {
      padding: 2px 8px;
      font-size: 11px;
    }

    .mermaid-zoom-btn {
      padding: 3px 7px;
      font-size: 11px;
    }

    .mermaid-visual {
      padding: 16px 14px;
      overflow-x: auto;
      background: var(--vscode-editor-background);
    }

    .mermaid-compare {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      padding: 12px;
    }

    .mermaid-pane {
      border: 1px solid var(--border-subtle);
      border-radius: 6px;
      padding: 10px;
      overflow-x: auto;
      min-width: 0;
      background: var(--surface-1);
    }

    .mermaid-pane-old { border-top: 2px solid var(--del-border); }
    .mermaid-pane-new { border-top: 2px solid var(--ins-border); }

    .mermaid-pane-title {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11px;
      font-weight: 600;
      opacity: 0.72;
      margin-bottom: 10px;
    }

    .mermaid-render {
      cursor: zoom-in;
      display: flex;
      justify-content: center;
    }

    .mermaid-render svg {
      max-width: 100%;
      height: auto;
    }

    /* Enhanced Mermaid node styling (crisp accents & subtle depth) */
    .mermaid-render .node rect,
    .mermaid-render .node circle,
    .mermaid-render .node ellipse,
    .mermaid-render .node polygon,
    .zoom-canvas .node rect,
    .zoom-canvas .node circle,
    .zoom-canvas .node ellipse,
    .zoom-canvas .node polygon {
      stroke-width: 1.5px !important;
      filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.32));
    }

    body:not(.vscode-light):not([data-preview-theme="paper"]) .mermaid-render .node rect,
    body:not(.vscode-light):not([data-preview-theme="paper"]) .zoom-canvas .node rect {
      fill: #211f29 !important;
      stroke: #e0527c !important;
    }

    body:not(.vscode-light):not([data-preview-theme="paper"]) .mermaid-render .node polygon,
    body:not(.vscode-light):not([data-preview-theme="paper"]) .zoom-canvas .node polygon {
      fill: #241e2e !important;
      stroke: #a855f7 !important;
    }

    body:not(.vscode-light):not([data-preview-theme="paper"]) .mermaid-render .actor,
    body:not(.vscode-light):not([data-preview-theme="paper"]) .zoom-canvas .actor {
      fill: #23212c !important;
      stroke: #8b9ab5 !important;
      filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.3));
    }

    body:not(.vscode-light):not([data-preview-theme="paper"]) .mermaid-render .edgeLabel rect,
    body:not(.vscode-light):not([data-preview-theme="paper"]) .zoom-canvas .edgeLabel rect {
      fill: #2b2d3a !important;
      opacity: 0.95 !important;
      rx: 4px;
      ry: 4px;
    }

    body.vscode-light .mermaid-render .node rect,
    body.vscode-light .zoom-canvas .node rect,
    body[data-preview-theme="paper"] .mermaid-render .node rect,
    body[data-preview-theme="paper"] .zoom-canvas .node rect {
      fill: #ffffff !important;
      stroke: #3b82f6 !important;
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.08));
    }

    body.vscode-light .mermaid-render .node polygon,
    body.vscode-light .zoom-canvas .node polygon,
    body[data-preview-theme="paper"] .mermaid-render .node polygon,
    body[data-preview-theme="paper"] .zoom-canvas .node polygon {
      fill: #f5f3ff !important;
      stroke: #8b5cf6 !important;
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.08));
    }

    body[data-preview-theme="paper"] .mermaid-render .actor,
    body[data-preview-theme="paper"] .zoom-canvas .actor {
      fill: #ffffff !important;
      stroke: #475569 !important;
      filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.08));
    }

    body[data-preview-theme="paper"] .mermaid-render .edgeLabel rect,
    body[data-preview-theme="paper"] .zoom-canvas .edgeLabel rect {
      fill: #f8f6f1 !important;
      opacity: 0.96 !important;
      rx: 4px;
      ry: 4px;
    }

    .mermaid-error {
      padding: 8px 10px;
      border-radius: 6px;
      background: var(--del-line-bg);
      border: 1px solid var(--del-border);
      font-size: 12px;
      font-family: var(--vscode-editor-font-family, monospace);
      white-space: pre-wrap;
    }

    .mermaid-source {
      padding: 0;
      border-top: 1px solid var(--border-subtle);
    }

    .mermaid-source pre {
      margin: 0;
      border: none;
      border-radius: 0;
      background: transparent;
      padding: 10px 14px;
      font-size: 12.5px;
    }

    /* Inline diff styles */
    ins.diff-ins {
      background: var(--ins-bg);
      text-decoration: none;
      border-radius: 3px;
      padding: 1px 3px;
    }

    del.diff-del {
      background: var(--del-bg);
      text-decoration: line-through;
      opacity: 0.85;
      border-radius: 3px;
      padding: 1px 3px;
    }

    .diff-block {
      border-left: 3px solid transparent;
      padding: 3px 12px;
      margin: 6px 0;
      border-radius: 0 6px 6px 0;
    }

    .diff-block-ins {
      border-left-color: var(--ins-border);
      background: var(--ins-line-bg);
    }

    .diff-block-del {
      border-left-color: var(--del-border);
      background: var(--del-line-bg);
    }

    .diff-block-del p,
    .diff-block-del li,
    .diff-block-del h1,
    .diff-block-del h2,
    .diff-block-del h3,
    .diff-block-del h4 {
      text-decoration: line-through;
      opacity: 0.82;
    }

    .diff-block-mod {
      border-left-color: var(--mod-border);
    }

    tr.diff-row-ins { background: var(--ins-line-bg); }
    tr.diff-row-del {
      background: var(--del-line-bg);
      text-decoration: line-through;
      opacity: 0.82;
    }

    td.diff-cell-ins, th.diff-cell-ins { background: var(--ins-line-bg); }
    td.diff-cell-del, th.diff-cell-del { background: var(--del-line-bg); }

    li.diff-li-ins {
      background: var(--ins-line-bg);
      border-radius: 4px;
      padding: 1px 5px;
    }

    li.diff-li-del {
      background: var(--del-line-bg);
      text-decoration: line-through;
      opacity: 0.82;
      border-radius: 4px;
      padding: 1px 5px;
    }

    .diff-code-ins {
      background: var(--ins-bg);
      display: inline;
      border-radius: 2px;
    }

    .diff-code-del {
      background: var(--del-bg);
      text-decoration: line-through;
      display: inline;
      border-radius: 2px;
    }

    /* Side-by-side layout */
    .sbs-view {
      max-width: 1480px;
      margin: 0 auto;
    }

    .sbs-header {
      position: sticky;
      top: var(--toolbar-h);
      z-index: 50;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      padding: 8px 4px;
      margin-bottom: 12px;
      background: var(--vscode-editor-background);
      border-bottom: 1px solid var(--border-subtle);
    }

    .sbs-col-title {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 11.5px;
      font-weight: 600;
      letter-spacing: 0.02em;
      opacity: 0.88;
    }

    .sbs-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      margin-bottom: 6px;
      position: relative;
    }

    .sbs-row::after {
      content: '';
      position: absolute;
      top: 0;
      bottom: 0;
      left: 50%;
      width: 1px;
      background: var(--border-subtle);
      pointer-events: none;
    }

    .sbs-cell {
      min-width: 0;
      padding: 4px 12px;
      border-radius: 6px;
      overflow-x: auto;
      border-left: 3px solid transparent;
    }

    .sbs-del {
      background: var(--del-line-bg);
      border-left-color: var(--del-border);
    }

    .sbs-ins {
      background: var(--ins-line-bg);
      border-left-color: var(--ins-border);
    }

    .sbs-card-row .sbs-cell {
      background: transparent;
      padding: 0 0 0 10px;
      border-radius: 0;
    }

    .sbs-card-row .sbs-empty {
      background: rgba(128, 128, 128, 0.03);
      border-left-color: transparent;
      border-radius: 6px;
    }

    .sbs-empty {
      background: rgba(128, 128, 128, 0.03);
      border-left-color: transparent;
    }

    .change-active {
      outline: 2px solid var(--active-outline);
      outline-offset: 2px;
      border-radius: 6px;
    }

    /* Zoom Lightbox Modal */
    .zoom-modal {
      position: fixed;
      inset: 0;
      z-index: 9999;
      background: rgba(0, 0, 0, 0.8);
      backdrop-filter: blur(4px);
      display: flex;
      flex-direction: column;
    }

    .zoom-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 16px;
      background: var(--vscode-editor-background);
      border-bottom: 1px solid var(--border-subtle);
    }

    .zoom-title {
      font-size: 13px;
      font-weight: 600;
    }

    .zoom-controls {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .zoom-level {
      font-size: 12px;
      font-variant-numeric: tabular-nums;
      min-width: 46px;
      text-align: center;
      opacity: 0.8;
    }

    .zoom-stage {
      flex: 1;
      overflow: hidden;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: grab;
      user-select: none;
    }

    .zoom-stage.dragging { cursor: grabbing; }

    .zoom-canvas {
      transform-origin: center center;
      padding: 24px 28px;
      background: var(--vscode-editor-background);
      border: 1px solid var(--border-subtle);
      border-radius: 10px;
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.55);
      width: min(86vw, 1360px);
      max-height: 82vh;
      overflow: auto;
    }

    .zoom-canvas.zoom-is-image {
      width: auto;
      max-width: 90vw;
      padding: 16px;
    }

    .zoom-canvas .mermaid-pane {
      padding: 16px 20px;
      margin-bottom: 14px;
    }

    .zoom-canvas .mermaid-pane:last-child {
      margin-bottom: 0;
    }

    .zoom-canvas .mermaid-render {
      width: 100%;
    }

    .zoom-canvas svg {
      width: 100% !important;
      max-width: none !important;
      height: auto !important;
      display: block;
    }

    .zoom-canvas img {
      max-width: 85vw;
      max-height: 78vh;
      display: block;
      border: none;
    }
  </style>
</head>
<body class="${onlyChanges ? 'only-changes' : ''}" data-preview-theme="${previewTheme}">
  <div class="toolbar">
    <div class="toolbar-left">
      <button id="btn-toc" class="${tocOpen ? 'active' : ''}" title="Toggle Table of Contents">${ICONS.toc}<span>TOC</span></button>
      <span class="toolbar-sep"></span>
      <span class="file-path" title="${escapeHtml(relativePath)}">${escapeHtml(relativePath)}</span>
      <button id="btn-ref" class="ref-btn" title="Change base Git ref">${ICONS.branch}<span>${escapeHtml(baseRefLabel)}</span>${ICONS.chevronDown}</button>
      <span class="${badgeClass}">${escapeHtml(badgeText)}</span>
    </div>
    <div class="toolbar-right">
      <button id="btn-review" class="${reviewOpen ? 'active' : ''}" title="Toggle PR Review Comments Drawer">${ICONS.comment}<span>Review</span><span id="review-count-badge" class="review-count-badge${unresolvedReviewCount === 0 ? ' empty' : ''}">${unresolvedReviewCount}</span></button>
      <button id="btn-edit-mode" title="Toggle Edit Mode (or double-click any Working Tree block)">${ICONS.edit}<span>Edit</span></button>
      <select id="select-theme" class="theme-select" title="Preview reading theme" aria-label="Preview reading theme">
        <option value="auto"${previewTheme === 'auto' ? ' selected' : ''}>Theme: VS Code</option>
        <option value="github"${previewTheme === 'github' ? ' selected' : ''}>Theme: GitHub</option>
        <option value="paper"${previewTheme === 'paper' ? ' selected' : ''}>Theme: Paper</option>
      </select>
      <button id="btn-only-changes" class="${onlyChanges ? 'active' : ''}" title="Hide unchanged blocks">${ICONS.filter}<span>Only changes</span></button>
      <div class="segmented" role="group" aria-label="Diff view mode">
        <button id="btn-inline" class="${mode === 'inline' ? 'active' : ''}">${ICONS.inline}<span>Inline</span></button>
        <button id="btn-sbs" class="${mode === 'side-by-side' ? 'active' : ''}">${ICONS.columns}<span>Side-by-side</span></button>
      </div>
      <span class="toolbar-sep"></span>
      <button id="btn-prev" class="icon-only" title="Previous change (p)" ${diff.stats.changes === 0 ? 'disabled' : ''}>${ICONS.up}</button>
      <span id="nav-counter" class="nav-counter">${diff.stats.changes > 0 ? `0 / ${diff.stats.changes}` : '0 / 0'}</span>
      <button id="btn-next" class="icon-only" title="Next change (n)" ${diff.stats.changes === 0 ? 'disabled' : ''}>${ICONS.down}</button>
      <span class="toolbar-sep"></span>
      <button id="btn-refresh" class="icon-only" title="Refresh diff">${ICONS.refresh}</button>
    </div>
  </div>
  ${bannerHtml}
  <div class="workspace">
    <aside id="toc-sidebar" class="toc-sidebar${tocOpen ? '' : ' hidden'}">
      <div class="toc-title">Contents</div>
      ${tocHtml}
    </aside>
    <main class="content markdown-body">
      <div id="view-inline" class="inline-view${mode === 'inline' ? '' : ' hidden'}">
        ${diff.inlineHtml}
        <div class="add-block-bar">
          <button type="button" class="add-block-btn" data-add-block>+ Add block to end of document</button>
        </div>
      </div>
      <div id="view-sbs" class="sbs-view${mode === 'side-by-side' ? '' : ' hidden'}">
        ${sideBySideHtml}
        <div class="add-block-bar">
          <button type="button" class="add-block-btn" data-add-block>+ Add block to end of document</button>
        </div>
      </div>
    </main>
    <aside id="review-sidebar" class="review-sidebar${reviewOpen ? '' : ' hidden'}">
      <div class="review-sidebar-header">
        <span>PR Review <span id="review-header-count">(${unresolvedReviewCount})</span></span>
        <button id="btn-review-clear" type="button" class="pr-mini-btn danger" title="Clear all review comments">Clear all</button>
      </div>
      <div class="review-sidebar-body">
        <div>
          <label class="review-note-label" for="review-general-note">General Note (optional)</label>
          <textarea id="review-general-note" class="pr-comment-textarea" rows="2" placeholder="Overall feedback for the AI agent..."></textarea>
        </div>
        <div id="review-drawer-list"></div>
        <div id="review-prompt-preview-box" class="review-prompt-preview hidden"></div>
      </div>
      <div class="review-sidebar-footer">
        <div class="review-footer-row">
          <button id="btn-copy-review-prompt" type="button" class="pr-btn pr-btn-primary">${ICONS.copy}<span id="copy-prompt-label">Copy Review Prompt</span></button>
          <button id="btn-preview-review-prompt" type="button" class="pr-btn" title="Preview generated prompt">Preview</button>
        </div>
      </div>
    </aside>
  </div>

  <div id="zoom-modal" class="zoom-modal hidden" role="dialog" aria-modal="true">
    <div class="zoom-toolbar">
      <span id="zoom-title" class="zoom-title">Diagram Preview</span>
      <div class="zoom-controls">
        <button id="zoom-out" type="button" title="Zoom out (-)">−</button>
        <span id="zoom-level" class="zoom-level">100%</span>
        <button id="zoom-in" type="button" title="Zoom in (+)">+</button>
        <button id="zoom-reset" type="button" title="Reset zoom (0)">Reset</button>
        <span class="toolbar-sep"></span>
        <button id="zoom-close" type="button" title="Close (Esc)">${ICONS.close}<span>Close</span></button>
      </div>
    </div>
    <div id="zoom-stage" class="zoom-stage">
      <div id="zoom-canvas" class="zoom-canvas"></div>
    </div>
  </div>

  ${mermaidTag}
  <script nonce="${nonce}">
    (function () {
      const vscode = acquireVsCodeApi();
      const totalChanges = ${diff.stats.changes};
      let currentMode = ${JSON.stringify(mode)};
      let previewTheme = ${JSON.stringify(previewTheme)};
      let onlyChanges = ${JSON.stringify(onlyChanges)};
      let tocOpen = ${JSON.stringify(tocOpen)};
      let reviewOpen = ${JSON.stringify(reviewOpen)};
      let activeIdx = -1;

      const btnToc = document.getElementById('btn-toc');
      const tocSidebar = document.getElementById('toc-sidebar');
      const btnReview = document.getElementById('btn-review');
      const reviewSidebar = document.getElementById('review-sidebar');
      const reviewCountBadge = document.getElementById('review-count-badge');
      const reviewHeaderCount = document.getElementById('review-header-count');
      const reviewGeneralNote = document.getElementById('review-general-note');
      const reviewDrawerList = document.getElementById('review-drawer-list');
      const reviewPromptPreviewBox = document.getElementById('review-prompt-preview-box');
      const btnCopyReviewPrompt = document.getElementById('btn-copy-review-prompt');
      const copyPromptLabel = document.getElementById('copy-prompt-label');
      const btnPreviewReviewPrompt = document.getElementById('btn-preview-review-prompt');
      const btnReviewClear = document.getElementById('btn-review-clear');
      const btnRef = document.getElementById('btn-ref');
      const btnEditMode = document.getElementById('btn-edit-mode');
      const selectTheme = document.getElementById('select-theme');
      const baseMarkdownB64 = ${JSON.stringify(baseMarkdownB64)};
      const rawMarkdownB64 = ${JSON.stringify(currentMarkdownB64)};
      const reviewState = ${initialReviewStateJson};
      if (!reviewState.comments) reviewState.comments = [];
      if (typeof reviewState.generalNote !== 'string') reviewState.generalNote = '';
      const explainStates = new Map();
      const pendingExplainRequests = new Map();
      let previewPromptVisible = false;
      let editMode = false;
      let preferredEditorMode = 'split';
      let activeEditor = null;
      const pendingImageRequests = new Map();
      const pendingPreviewRequests = new Map();
      const btnOnlyChanges = document.getElementById('btn-only-changes');
      const btnInline = document.getElementById('btn-inline');
      const btnSbs = document.getElementById('btn-sbs');
      const viewInline = document.getElementById('view-inline');
      const viewSbs = document.getElementById('view-sbs');
      const btnPrev = document.getElementById('btn-prev');
      const btnNext = document.getElementById('btn-next');
      const btnRefresh = document.getElementById('btn-refresh');
      const navCounter = document.getElementById('nav-counter');

      function decodeBase64Utf8(b64) {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) {
          bytes[i] = bin.charCodeAt(i);
        }
        return new TextDecoder('utf-8').decode(bytes);
      }

      async function renderMermaidDiagrams() {
        if (typeof mermaid === 'undefined') {
          return;
        }
        const isPaper = previewTheme === 'paper';
        const isDark = !isPaper && (document.body.classList.contains('vscode-dark') ||
          document.body.classList.contains('vscode-high-contrast'));

        mermaid.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          themeVariables: isDark
            ? {
                darkMode: true,
                background: 'transparent',
                primaryColor: '#242b38',
                primaryTextColor: '#e6edf3',
                primaryBorderColor: '#4c5b75',
                secondaryColor: '#1c2330',
                tertiaryColor: '#2d3546',
                lineColor: '#8b9ab5',
                edgeLabelBackground: '#1b202b',
                clusterBkg: '#1c222e',
                clusterBorder: '#3b465b',
                actorBkg: '#242b38',
                actorBorder: '#58a6ff',
                actorTextColor: '#e6edf3',
                signalColor: '#8b9ab5',
                signalTextColor: '#e6edf3',
                fontFamily: 'var(--vscode-font-family, -apple-system, sans-serif)',
                fontSize: '13px',
              }
            : {
                darkMode: false,
                background: 'transparent',
                primaryColor: '#f3f6fb',
                primaryTextColor: '#1f2328',
                primaryBorderColor: '#98a6bd',
                secondaryColor: '#eaeef5',
                lineColor: '#59636e',
                edgeLabelBackground: '#ffffff',
                actorBkg: '#f3f6fb',
                actorBorder: '#0969da',
                actorTextColor: '#1f2328',
                fontFamily: 'var(--vscode-font-family, -apple-system, sans-serif)',
                fontSize: '13px',
              },
        });

        const nodes = document.querySelectorAll('.mermaid-render[data-mermaid-b64]');
        let renderSeq = 0;
        for (const node of nodes) {
          const b64 = node.getAttribute('data-mermaid-b64');
          if (!b64) {
            continue;
          }
          const src = decodeBase64Utf8(b64);
          try {
            const id = 'mmd-' + (++renderSeq) + '-' + Date.now();
            const result = await mermaid.render(id, src);
            node.innerHTML = result.svg;
          } catch (err) {
            const msg = err && err.message ? err.message : String(err);
            node.innerHTML = '<div class="mermaid-error">Mermaid syntax error:\\n' +
              msg.replace(/</g, '&lt;') + '</div>';
          }
        }
      }

      function applyMermaidCardView(card, view) {
        const visual = card.querySelector('.mermaid-visual');
        const source = card.querySelector('.mermaid-source');
        if (!visual || !source) {
          return;
        }
        card.setAttribute('data-mermaid-view', view);
        visual.classList.toggle('hidden', view === 'code');
        source.classList.toggle('hidden', view === 'diagram');
        card.querySelectorAll('[data-mermaid-view-btn]').forEach((b) => {
          b.classList.toggle('active', b.getAttribute('data-mermaid-view-btn') === view);
        });
      }

      document.querySelectorAll('[data-mermaid-view-btn]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const view = btn.getAttribute('data-mermaid-view-btn');
          const card = btn.closest('.mermaid-card');
          if (!card || !view) {
            return;
          }
          const pairId = card.getAttribute('data-mermaid-pair');
          if (pairId) {
            document.querySelectorAll('.mermaid-card[data-mermaid-pair="' + CSS.escape(pairId) + '"]').forEach((c) => {
              applyMermaidCardView(c, view);
            });
          } else {
            applyMermaidCardView(card, view);
          }
        });
      });

      // Zoom Lightbox
      const zoomModal = document.getElementById('zoom-modal');
      const zoomTitle = document.getElementById('zoom-title');
      const zoomStage = document.getElementById('zoom-stage');
      const zoomCanvas = document.getElementById('zoom-canvas');
      const zoomLevelEl = document.getElementById('zoom-level');
      const btnZoomIn = document.getElementById('zoom-in');
      const btnZoomOut = document.getElementById('zoom-out');
      const btnZoomReset = document.getElementById('zoom-reset');
      const btnZoomClose = document.getElementById('zoom-close');

      let zoomScale = 1;
      let panX = 0;
      let panY = 0;
      let isDragging = false;
      let dragStartX = 0;
      let dragStartY = 0;

      function updateZoomTransform() {
        zoomCanvas.style.transform = 'translate(' + panX + 'px, ' + panY + 'px) scale(' + zoomScale + ')';
        zoomLevelEl.textContent = Math.round(zoomScale * 100) + '%';
      }

      function openZoomModal(title, htmlContent, isImage) {
        zoomTitle.textContent = title || 'Preview';
        zoomCanvas.classList.toggle('zoom-is-image', Boolean(isImage));
        zoomCanvas.innerHTML = htmlContent;
        // Remove inline max-width restrictions on cloned Mermaid SVGs so they expand cleanly
        zoomCanvas.querySelectorAll('svg').forEach((svg) => {
          svg.style.maxWidth = 'none';
          svg.removeAttribute('height');
          svg.setAttribute('width', '100%');
        });
        zoomScale = 1;
        panX = 0;
        panY = 0;
        updateZoomTransform();
        zoomModal.classList.remove('hidden');
      }

      function closeZoomModal() {
        zoomModal.classList.add('hidden');
        zoomCanvas.innerHTML = '';
      }

      btnZoomIn.addEventListener('click', () => {
        zoomScale = Math.min(4, +(zoomScale + 0.25).toFixed(2));
        updateZoomTransform();
      });

      btnZoomOut.addEventListener('click', () => {
        zoomScale = Math.max(0.25, +(zoomScale - 0.25).toFixed(2));
        updateZoomTransform();
      });

      btnZoomReset.addEventListener('click', () => {
        zoomScale = 1;
        panX = 0;
        panY = 0;
        updateZoomTransform();
      });

      btnZoomClose.addEventListener('click', closeZoomModal);

      zoomStage.addEventListener('wheel', (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.15 : -0.15;
        zoomScale = Math.min(4, Math.max(0.25, +(zoomScale + delta).toFixed(2)));
        updateZoomTransform();
      }, { passive: false });

      zoomStage.addEventListener('mousedown', (e) => {
        if (e.target === zoomStage) {
          closeZoomModal();
          return;
        }
        isDragging = true;
        dragStartX = e.clientX - panX;
        dragStartY = e.clientY - panY;
        zoomStage.classList.add('dragging');
      });

      window.addEventListener('mousemove', (e) => {
        if (!isDragging) {
          return;
        }
        panX = e.clientX - dragStartX;
        panY = e.clientY - dragStartY;
        updateZoomTransform();
      });

      window.addEventListener('mouseup', () => {
        isDragging = false;
        zoomStage.classList.remove('dragging');
      });

      document.querySelectorAll('[data-mermaid-zoom]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const card = btn.closest('.mermaid-card');
          if (!card) {
            return;
          }
          const visual = card.querySelector('.mermaid-visual');
          if (!visual) {
            return;
          }
          const title = btn.getAttribute('data-zoom-title') || 'Mermaid Diagram';
          openZoomModal(title, visual.innerHTML);
        });
      });

      document.querySelectorAll('.mermaid-render').forEach((node) => {
        node.addEventListener('click', () => {
          const card = node.closest('.mermaid-card');
          const title = card ? (card.querySelector('.mermaid-label')?.textContent || 'Mermaid Diagram') : 'Mermaid Diagram';
          openZoomModal(title, node.innerHTML);
        });
      });

      document.querySelectorAll('.markdown-body img').forEach((img) => {
        img.addEventListener('click', (e) => {
          if (editMode) {
            e.preventDefault();
            e.stopPropagation();
            const block = img.closest('.editable-block');
            if (block) {
              openBlockEditor(block);
            }
            return;
          }
          const title = img.getAttribute('alt') || 'Image Preview';
          openZoomModal(title, img.outerHTML, true);
        });
      });

      const currentSourceLines = decodeBase64Utf8(rawMarkdownB64).split('\\n');

      const SLASH_SUGGESTIONS = ${JSON.stringify(SLASH_SUGGESTIONS)};

      function autoResizeTextarea(ta) {
        ta.style.height = 'auto';
        ta.style.height = Math.max(78, Math.min(460, ta.scrollHeight + 4)) + 'px';
      }

      function wrapSelection(ta, before, after, placeholder) {
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const selected = ta.value.slice(start, end) || placeholder;
        const replacement = before + selected + after;
        ta.setRangeText(replacement, start, end, 'select');
        ta.focus();
        autoResizeTextarea(ta);
      }

      function insertAtLineStart(ta, prefix) {
        const start = ta.selectionStart;
        const lineStart = ta.value.lastIndexOf('\\n', start - 1) + 1;
        ta.setRangeText(prefix, lineStart, lineStart, 'end');
        ta.focus();
        autoResizeTextarea(ta);
      }

      function applyPickedImageToTextarea(ta, relPath, fileName) {
        const val = ta.value;
        // If block already contains an HTML <img src="...">, replace its src directly
        if (/<img\\b[^>]*\\bsrc\\s*=\\s*["'][^"']*["']/i.test(val)) {
          ta.value = val.replace(
            /(<img\\b[^>]*?\\bsrc\\s*=\\s*)(["'])[^"']*\\2/i,
            '$1$2' + relPath + '$2'
          );
          autoResizeTextarea(ta);
          ta.focus();
          return;
        }
        // If block already contains a Markdown image ![alt](src), replace its src directly
        if (/!\\[[^\\]]*\\]\\([^)]+\\)/.test(val)) {
          ta.value = val.replace(/(!\\[[^\\]]*\\]\\()[^)]+(\\))/, '$1' + relPath + '$2');
          autoResizeTextarea(ta);
          ta.focus();
          return;
        }
        // Otherwise insert a new Markdown image at cursor
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const snippet = '![' + (fileName || 'image') + '](' + relPath + ')';
        ta.setRangeText(snippet, start, end, 'end');
        autoResizeTextarea(ta);
        ta.focus();
      }

      window.addEventListener('message', (event) => {
        const msg = event.data;
        if (!msg) {
          return;
        }
        if (msg.type === 'imagePicked' && msg.requestId) {
          const cb = pendingImageRequests.get(msg.requestId);
          if (cb) {
            pendingImageRequests.delete(msg.requestId);
            cb(msg.relativePath, msg.fileName);
          }
        } else if (msg.type === 'blockPreviewResult' && msg.requestId) {
          const cb = pendingPreviewRequests.get(msg.requestId);
          if (cb) {
            pendingPreviewRequests.delete(msg.requestId);
            cb(msg.html || '', Boolean(msg.hasMermaid));
          }
        } else if (msg.type === 'reviewPromptCopied') {
          if (copyPromptLabel) {
            copyPromptLabel.textContent = 'Copied!';
            setTimeout(() => {
              copyPromptLabel.textContent = 'Copy Review Prompt';
            }, 1800);
          }
          if (previewPromptVisible && reviewPromptPreviewBox && typeof msg.prompt === 'string') {
            reviewPromptPreviewBox.textContent = msg.prompt || '(No active comments)';
          }
        } else if (msg.type === 'reviewPromptPreview') {
          if (reviewPromptPreviewBox) {
            reviewPromptPreviewBox.textContent =
              msg.prompt || 'Add at least one unresolved comment or general note to preview the prompt.';
          }
        } else if (msg.type === 'explainChunk' && msg.requestId) {
          const st = pendingExplainRequests.get(msg.requestId);
          if (st) {
            st.text += msg.chunk || '';
            st.status = 'streaming';
            explainStates.set(st.blockKey, st);
            renderExplainForBlockKey(st.blockKey);
          }
        } else if (msg.type === 'explainDone' && msg.requestId) {
          const st = pendingExplainRequests.get(msg.requestId);
          if (st) {
            pendingExplainRequests.delete(msg.requestId);
            st.status = 'done';
            st.text = msg.explanation || st.text;
            st.providerLabel = msg.providerLabel || '';
            st.cached = Boolean(msg.cached);
            explainStates.set(st.blockKey, st);
            renderExplainForBlockKey(st.blockKey);
          }
        } else if (msg.type === 'explainError' && msg.requestId) {
          const st = pendingExplainRequests.get(msg.requestId);
          if (st) {
            pendingExplainRequests.delete(msg.requestId);
            st.status = 'error';
            st.error = msg.error || 'Failed to explain change.';
            explainStates.set(st.blockKey, st);
            renderExplainForBlockKey(st.blockKey);
          }
        }
      });

      function requestImagePick(onPicked) {
        const requestId = 'img-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
        pendingImageRequests.set(requestId, onPicked);
        vscode.postMessage({ type: 'pickImage', requestId });
      }

      function requestLivePreview(markdown, onRendered) {
        const requestId = 'prev-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
        pendingPreviewRequests.set(requestId, onRendered);
        vscode.postMessage({ type: 'previewBlock', requestId, markdown });
      }

      function domToMarkdown(root) {
        function serializeChildren(node) {
          let out = '';
          node.childNodes.forEach((child) => {
            out += serializeNode(child);
          });
          return out;
        }

        function serializeNode(node) {
          if (node.nodeType === 3) {
            return node.nodeValue || '';
          }
          if (node.nodeType !== 1) {
            return '';
          }
          const tag = node.tagName.toLowerCase();
          if (tag === 'br') return '\\n';
          if (tag === 'hr') return '---\\n\\n';
          if (tag === 'strong' || tag === 'b') {
            const inner = serializeChildren(node).trim();
            return inner ? '**' + inner + '**' : '';
          }
          if (tag === 'em' || tag === 'i') {
            const inner = serializeChildren(node).trim();
            return inner ? '*' + inner + '*' : '';
          }
          if (tag === 'del' || tag === 's' || tag === 'strike') {
            const inner = serializeChildren(node).trim();
            return inner ? '~~' + inner + '~~' : '';
          }
          if (tag === 'code') {
            if (node.parentElement && node.parentElement.tagName.toLowerCase() === 'pre') {
              return node.textContent || '';
            }
            return String.fromCharCode(96) + (node.textContent || '') + String.fromCharCode(96);
          }
          if (tag === 'pre') {
            const lang = node.getAttribute('data-lang') || '';
            const fence = String.fromCharCode(96, 96, 96);
            return fence + lang + '\\n' + (node.textContent || '').replace(/\\n$/, '') + '\\n' + fence + '\\n\\n';
          }
          if (tag === 'a') {
            const href = node.getAttribute('href') || '';
            const text = serializeChildren(node).trim() || href;
            return '[' + text + '](' + href + ')';
          }
          if (tag === 'img') {
            const src = node.getAttribute('data-raw-src') || node.getAttribute('src') || '';
            const alt = node.getAttribute('alt') || '';
            return '![' + alt + '](' + src + ')';
          }
          if (/^h[1-6]$/.test(tag)) {
            const lvl = Number(tag[1]);
            return '#'.repeat(lvl) + ' ' + serializeChildren(node).trim() + '\\n\\n';
          }
          if (tag === 'blockquote') {
            const inner = serializeChildren(node).trim();
            return inner.split('\\n').map((l) => '> ' + l).join('\\n') + '\\n\\n';
          }
          if (tag === 'ul') {
            let out = '';
            Array.from(node.children).forEach((li) => {
              if (li.tagName.toLowerCase() === 'li') {
                const cb = li.querySelector('input[type="checkbox"]');
                const prefix = cb ? (cb.checked ? '- [x] ' : '- [ ] ') : '- ';
                out += prefix + serializeChildren(li).trim() + '\\n';
              }
            });
            return out + '\\n';
          }
          if (tag === 'ol') {
            let out = '';
            let idx = 1;
            Array.from(node.children).forEach((li) => {
              if (li.tagName.toLowerCase() === 'li') {
                out += (idx++) + '. ' + serializeChildren(li).trim() + '\\n';
              }
            });
            return out + '\\n';
          }
          if (tag === 'p' || tag === 'div') {
            const inner = serializeChildren(node).trim();
            return inner ? inner + '\\n\\n' : '';
          }
          return serializeChildren(node);
        }

        return serializeChildren(root).replace(/\\n{3,}/g, '\\n\\n').trim();
      }

      function closeActiveEditor() {
        if (!activeEditor) {
          return;
        }
        activeEditor.editorEl.remove();
        if (activeEditor.blockEl) {
          activeEditor.blockEl.classList.remove('hidden');
        }
        activeEditor = null;
      }

      function openBlockEditor(blockEl, customRange) {
        closeActiveEditor();

        const startLine = customRange
          ? customRange.startLine
          : Number(blockEl.getAttribute('data-src-start'));
        const endLine = customRange
          ? customRange.endLine
          : Number(blockEl.getAttribute('data-src-end'));

        if (Number.isNaN(startLine) || Number.isNaN(endLine)) {
          return;
        }

        const initialText = customRange
          ? ''
          : currentSourceLines.slice(startLine, endLine).join('\\n');

        const editorEl = document.createElement('div');
        editorEl.className = 'block-editor';

        const isComplexBlock =
          /^---\\n/.test(initialText) ||
          new RegExp(String.fromCharCode(96, 96, 96) + 'mermaid', 'i').test(initialText) ||
          /\\$\\$/.test(initialText) ||
          /<(?:p|div|h[1-6]|table|details|img)\\b[^>]*>/i.test(initialText);

        let editorMode = isComplexBlock && preferredEditorMode === 'visual' ? 'split' : preferredEditorMode;

        editorEl.innerHTML =
          '<div class="editor-toolbar">' +
            '<div class="editor-toolbar-group">' +
              '<button type="button" class="fmt-btn" data-fmt="bold" title="Bold (Cmd/Ctrl+B)"><strong>B</strong></button>' +
              '<button type="button" class="fmt-btn" data-fmt="italic" title="Italic (Cmd/Ctrl+I)"><em>I</em></button>' +
              '<button type="button" class="fmt-btn" data-fmt="strike" title="Strikethrough"><s>S</s></button>' +
              '<button type="button" class="fmt-btn" data-fmt="code" title="Inline code">&lt;/&gt;</button>' +
              '<button type="button" class="fmt-btn" data-fmt="link" title="Link (Cmd/Ctrl+K)">Link</button>' +
              '<span class="editor-toolbar-sep"></span>' +
              '<button type="button" class="fmt-btn" data-fmt="h2" title="Heading 2">H2</button>' +
              '<button type="button" class="fmt-btn" data-fmt="list" title="Bullet list">• List</button>' +
              '<button type="button" class="fmt-btn" data-fmt="task" title="Checklist">☑ Task</button>' +
              '<button type="button" class="fmt-btn" data-fmt="alert" title="GitHub Note Alert">Alert</button>' +
              '<button type="button" class="fmt-btn" data-fmt="table" title="Insert table">Table</button>' +
              '<button type="button" class="fmt-btn" data-fmt="math" title="KaTeX Math">Math</button>' +
              '<button type="button" class="fmt-btn" data-fmt="html-center" title="HTML Centered block">HTML</button>' +
              '<span class="editor-toolbar-sep"></span>' +
              '<button type="button" class="fmt-btn fmt-btn-accent" data-fmt="image" title="Insert or replace image from workspace">🖼 Image</button>' +
            '</div>' +
            '<div class="editor-mode-tabs" role="tablist">' +
              '<button type="button" class="editor-mode-btn" data-editor-mode="visual" title="Edit formatted text directly (WYSIWYG)">Visual</button>' +
              '<button type="button" class="editor-mode-btn" data-editor-mode="split" title="Markdown + Live Preview side-by-side">Split</button>' +
              '<button type="button" class="editor-mode-btn" data-editor-mode="markdown" title="Markdown / HTML code only">Markdown</button>' +
            '</div>' +
          '</div>' +
          '<div class="editor-visual-note hidden">This block uses raw HTML / Mermaid / KaTeX / Frontmatter — Split mode preserves exact syntax.</div>' +
          '<div class="editor-body">' +
            '<div class="editor-source-pane">' +
              '<textarea class="editor-textarea" spellcheck="false" placeholder="Write Markdown or HTML... Type / on a new line for styling suggestions"></textarea>' +
              '<div class="slash-menu hidden"></div>' +
            '</div>' +
            '<div class="editor-preview-pane markdown-body">' +
              '<div class="editor-preview-label">Live Preview</div>' +
              '<div class="editor-preview-content"></div>' +
            '</div>' +
            '<div class="editor-visual-pane markdown-body hidden" contenteditable="true"></div>' +
          '</div>' +
          '<div class="editor-footer">' +
            '<span class="editor-hint">Cmd/Ctrl+Enter Save · Esc Cancel · Type <code>/</code> for styling suggestions</span>' +
            '<div class="editor-actions">' +
              '<button type="button" data-editor-cancel>Cancel</button>' +
              '<button type="button" class="editor-btn-save" data-editor-save>Save</button>' +
            '</div>' +
          '</div>';

        const ta = editorEl.querySelector('.editor-textarea');
        const slashMenu = editorEl.querySelector('.slash-menu');
        const editorBody = editorEl.querySelector('.editor-body');
        const sourcePane = editorEl.querySelector('.editor-source-pane');
        const previewPane = editorEl.querySelector('.editor-preview-pane');
        const previewContent = editorEl.querySelector('.editor-preview-content');
        const visualPane = editorEl.querySelector('.editor-visual-pane');
        const visualNote = editorEl.querySelector('.editor-visual-note');
        ta.value = initialText;

        let previewTimer = null;
        let visualDirty = false;

        function refreshPreview(markdownText, targetEl) {
          requestLivePreview(markdownText, (html, hasMermaid) => {
            targetEl.innerHTML = html || '<p style="opacity:0.45;">Nothing to preview yet...</p>';
            if (hasMermaid) {
              void renderMermaidDiagrams();
            }
          });
        }

        function scheduleLivePreview() {
          if (editorMode !== 'split') {
            return;
          }
          if (previewTimer) {
            clearTimeout(previewTimer);
          }
          previewTimer = setTimeout(() => {
            refreshPreview(ta.value, previewContent);
          }, 140);
        }

        function setEditorMode(nextMode) {
          if (editorMode === 'visual' && nextMode !== 'visual' && visualDirty) {
            ta.value = domToMarkdown(visualPane);
            visualDirty = false;
          }
          editorMode = nextMode;
          preferredEditorMode = nextMode;

          editorEl.querySelectorAll('[data-editor-mode]').forEach((b) => {
            b.classList.toggle('active', b.getAttribute('data-editor-mode') === nextMode);
          });

          editorBody.classList.toggle('mode-split', nextMode === 'split');
          sourcePane.classList.toggle('hidden', nextMode === 'visual');
          previewPane.classList.toggle('hidden', nextMode !== 'split');
          visualPane.classList.toggle('hidden', nextMode !== 'visual');
          visualNote.classList.toggle('hidden', !(nextMode === 'visual' && isComplexBlock));

          if (nextMode === 'split') {
            refreshPreview(ta.value, previewContent);
            autoResizeTextarea(ta);
            ta.focus();
          } else if (nextMode === 'markdown') {
            autoResizeTextarea(ta);
            ta.focus();
          } else if (nextMode === 'visual') {
            visualDirty = false;
            refreshPreview(ta.value, visualPane);
            setTimeout(() => visualPane.focus(), 40);
          }
        }

        visualPane.addEventListener('input', () => {
          visualDirty = true;
        });

        visualPane.addEventListener('keydown', (e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            saveEdit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            closeActiveEditor();
          }
        });

        editorEl.querySelectorAll('[data-editor-mode]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const m = btn.getAttribute('data-editor-mode');
            if (m) {
              setEditorMode(m);
            }
          });
        });

        if (blockEl) {
          blockEl.classList.add('hidden');
          blockEl.insertAdjacentElement('afterend', editorEl);
        } else if (customRange && customRange.anchorEl) {
          customRange.anchorEl.insertAdjacentElement(
            customRange.position || 'afterend',
            editorEl
          );
        } else {
          const targetContainer = getActiveContainer();
          const addBar = targetContainer.querySelector('.add-block-bar');
          if (addBar) {
            addBar.insertAdjacentElement('beforebegin', editorEl);
          } else {
            targetContainer.appendChild(editorEl);
          }
        }

        activeEditor = { blockEl, editorEl, startLine, endLine };
        setEditorMode(editorMode);
        if (editorMode !== 'visual') {
          ta.setSelectionRange(ta.value.length, ta.value.length);
        }

        let slashMatches = [];
        let slashActiveIdx = 0;

        function hideSlashMenu() {
          slashMenu.classList.add('hidden');
          slashMatches = [];
        }

        function applySlashItem(item) {
          const cursor = ta.selectionStart;
          const lineStart = ta.value.lastIndexOf('\\n', cursor - 1) + 1;
          ta.setRangeText('', lineStart, cursor, 'end');
          hideSlashMenu();
          if (item.action === 'pickImage') {
            requestImagePick((relPath, fileName) => {
              applyPickedImageToTextarea(ta, relPath, fileName);
              if (editorMode === 'split') {
                refreshPreview(ta.value, previewContent);
              }
            });
            return;
          }
          ta.setRangeText(item.snippet, ta.selectionStart, ta.selectionEnd, 'end');
          autoResizeTextarea(ta);
          scheduleLivePreview();
          ta.focus();
        }

        function updateSlashMenu() {
          const cursor = ta.selectionStart;
          const lineStart = ta.value.lastIndexOf('\\n', cursor - 1) + 1;
          const linePrefix = ta.value.slice(lineStart, cursor);
          if (!/^\\/[a-z0-9-]*$/i.test(linePrefix)) {
            hideSlashMenu();
            return;
          }
          const query = linePrefix.toLowerCase();
          slashMatches = SLASH_SUGGESTIONS.filter(
            (s) => s.cmd.startsWith(query) || s.label.toLowerCase().includes(query.slice(1))
          );
          if (slashMatches.length === 0) {
            hideSlashMenu();
            return;
          }
          slashActiveIdx = 0;
          renderSlashMenu();
        }

        function renderSlashMenu() {
          slashMenu.innerHTML = slashMatches
            .map(
              (item, idx) =>
                '<div class="slash-item' +
                (idx === slashActiveIdx ? ' active' : '') +
                '" data-slash-idx="' +
                idx +
                '"><span class="slash-item-label">' +
                item.cmd +
                ' · ' +
                item.label +
                '</span><span class="slash-item-desc">' +
                item.desc +
                '</span></div>'
            )
            .join('');
          slashMenu.classList.remove('hidden');
          slashMenu.querySelectorAll('.slash-item').forEach((el) => {
            el.addEventListener('mousedown', (e) => {
              e.preventDefault();
              const idx = Number(el.getAttribute('data-slash-idx'));
              if (slashMatches[idx]) {
                applySlashItem(slashMatches[idx]);
              }
            });
          });
        }

        function saveEdit() {
          if (editorMode === 'visual' && visualDirty) {
            ta.value = domToMarkdown(visualPane);
          }
          let newText = ta.value;
          if (customRange) {
            if (!newText.trim()) {
              closeActiveEditor();
              return;
            }
            const prevLine = startLine > 0 ? currentSourceLines[startLine - 1] : '';
            const nextLine =
              startLine < currentSourceLines.length ? currentSourceLines[startLine] : '';
            const needLeadingBlank = startLine > 0 && prevLine.trim() !== '';
            const needTrailingBlank =
              startLine < currentSourceLines.length && nextLine.trim() !== '';
            newText =
              (needLeadingBlank ? '\\n' : '') +
              newText.replace(/^\\n+|\\n+$/g, '') +
              (needTrailingBlank ? '\\n' : '');
          }
          vscode.postMessage({
            type: 'applyBlockEdit',
            startLine,
            endLine,
            newText,
          });
          closeActiveEditor();
        }

        ta.addEventListener('input', () => {
          autoResizeTextarea(ta);
          updateSlashMenu();
          scheduleLivePreview();
        });

        ta.addEventListener('keydown', (e) => {
          if (!slashMenu.classList.contains('hidden')) {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              slashActiveIdx = (slashActiveIdx + 1) % slashMatches.length;
              renderSlashMenu();
              return;
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              slashActiveIdx = (slashActiveIdx - 1 + slashMatches.length) % slashMatches.length;
              renderSlashMenu();
              return;
            }
            if (e.key === 'Enter' || e.key === 'Tab') {
              e.preventDefault();
              if (slashMatches[slashActiveIdx]) {
                applySlashItem(slashMatches[slashActiveIdx]);
              }
              return;
            }
            if (e.key === 'Escape') {
              e.preventDefault();
              hideSlashMenu();
              return;
            }
          }

          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            saveEdit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            closeActiveEditor();
          } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
            e.preventDefault();
            wrapSelection(ta, '**', '**', 'bold text');
          } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'i') {
            e.preventDefault();
            wrapSelection(ta, '*', '*', 'italic text');
          } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
            e.preventDefault();
            wrapSelection(ta, '[', '](https://)', 'link text');
          }
        });

        editorEl.querySelectorAll('[data-fmt]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const fmt = btn.getAttribute('data-fmt');
            if (editorMode === 'visual') {
              visualPane.focus();
              if (fmt === 'bold') { document.execCommand('bold'); visualDirty = true; return; }
              if (fmt === 'italic') { document.execCommand('italic'); visualDirty = true; return; }
              if (fmt === 'strike') { document.execCommand('strikeThrough'); visualDirty = true; return; }
              if (fmt === 'h2') { document.execCommand('formatBlock', false, '<h2>'); visualDirty = true; return; }
              if (fmt === 'list') { document.execCommand('insertUnorderedList'); visualDirty = true; return; }
              // For rich Markdown/HTML/Image snippets, switch seamlessly to Split mode
              setEditorMode('split');
            }
            if (fmt === 'bold') wrapSelection(ta, '**', '**', 'bold text');
            else if (fmt === 'italic') wrapSelection(ta, '*', '*', 'italic text');
            else if (fmt === 'strike') wrapSelection(ta, '~~', '~~', 'strikethrough');
            else if (fmt === 'code') wrapSelection(ta, String.fromCharCode(96), String.fromCharCode(96), 'code');
            else if (fmt === 'link') wrapSelection(ta, '[', '](https://)', 'link text');
            else if (fmt === 'h2') insertAtLineStart(ta, '## ');
            else if (fmt === 'list') insertAtLineStart(ta, '- ');
            else if (fmt === 'task') insertAtLineStart(ta, '- [ ] ');
            else if (fmt === 'alert') insertAtLineStart(ta, '> [!NOTE]\\n> ');
            else if (fmt === 'table') {
              wrapSelection(ta, '', '\\n| Column A | Column B |\\n| --- | --- |\\n| Value 1 | Value 2 |', '');
            } else if (fmt === 'math') {
              wrapSelection(ta, '$$\\n', '\\n$$', 'E = mc^2');
            } else if (fmt === 'html-center') {
              wrapSelection(ta, '<p align="center">\\n  ', '\\n</p>', 'Centered content');
            } else if (fmt === 'image') {
              requestImagePick((relPath, fileName) => {
                applyPickedImageToTextarea(ta, relPath, fileName);
                if (editorMode === 'split') {
                  refreshPreview(ta.value, previewContent);
                }
              });
              return;
            }
            scheduleLivePreview();
          });
        });

        editorEl.querySelector('[data-editor-cancel]').addEventListener('click', closeActiveEditor);
        editorEl.querySelector('[data-editor-save]').addEventListener('click', saveEdit);
      }

      // --- PR-style Review Comments & Explain Change ---
      const baseSourceText = baseMarkdownB64 ? decodeBase64Utf8(baseMarkdownB64) : '';
      const baseSourceLines = baseSourceText ? baseSourceText.split('\\n') : [];

      function escapeHtmlInline(text) {
        return String(text || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      function formatSimpleMarkdown(md) {
        const lines = String(md || '').split('\\n');
        let html = '';
        let inList = false;
        const backtickRe = new RegExp(
          String.fromCharCode(96) + '([^' + String.fromCharCode(96) + ']+)' + String.fromCharCode(96),
          'g'
        );
        const formatInline = (s) =>
          escapeHtmlInline(s)
            .replace(backtickRe, '<code>$1</code>')
            .replace(/\\*\\*([^*]+)\\*\\*/g, '<strong>$1</strong>')
            .replace(/\\*([^*]+)\\*/g, '<em>$1</em>');
        for (const raw of lines) {
          const line = raw.trim();
          if (!line) {
            if (inList) {
              html += '</ul>';
              inList = false;
            }
            continue;
          }
          const bulletMatch = line.match(/^[-*•]\\s+(.*)$/);
          if (bulletMatch) {
            if (!inList) {
              html += '<ul>';
              inList = true;
            }
            html += '<li>' + formatInline(bulletMatch[1]) + '</li>';
          } else {
            if (inList) {
              html += '</ul>';
              inList = false;
            }
            html += '<p>' + formatInline(line) + '</p>';
          }
        }
        if (inList) html += '</ul>';
        return html;
      }

      function getBlockMeta(blockEl) {
        const changeAttr = blockEl.getAttribute('data-change-idx');
        const changeIndex = changeAttr !== null && changeAttr !== '' ? Number(changeAttr) : undefined;
        const kind = blockEl.getAttribute('data-diff-kind') || 'equal';
        const blockTag = blockEl.getAttribute('data-block-tag') || '';
        const heading = blockEl.getAttribute('data-heading') || '';
        const oldStartAttr = blockEl.getAttribute('data-old-start');
        const oldEndAttr = blockEl.getAttribute('data-old-end');
        const newStartAttr = blockEl.getAttribute('data-src-start');
        const newEndAttr = blockEl.getAttribute('data-src-end');
        const oldStart = oldStartAttr !== null && oldStartAttr !== '' ? Number(oldStartAttr) : undefined;
        const oldEnd = oldEndAttr !== null && oldEndAttr !== '' ? Number(oldEndAttr) : undefined;
        const newStart = newStartAttr !== null && newStartAttr !== '' ? Number(newStartAttr) : undefined;
        const newEnd = newEndAttr !== null && newEndAttr !== '' ? Number(newEndAttr) : undefined;

        let blockKey = '';
        if (changeIndex !== undefined) {
          blockKey = 'chg:' + changeIndex;
        } else if (newStart !== undefined && newEnd !== undefined) {
          blockKey = 'new:' + newStart + '-' + newEnd;
        } else if (oldStart !== undefined && oldEnd !== undefined) {
          blockKey = 'old:' + oldStart + '-' + oldEnd;
        } else {
          blockKey = 'blk:' + kind + ':' + blockTag;
        }

        const oldSnippet =
          oldStart !== undefined && oldEnd !== undefined
            ? baseSourceLines.slice(oldStart, oldEnd).join('\\n')
            : '';
        const newSnippet =
          newStart !== undefined && newEnd !== undefined
            ? currentSourceLines.slice(newStart, newEnd).join('\\n')
            : '';

        return {
          blockKey,
          changeIndex,
          kind,
          blockTag,
          heading,
          oldStart,
          oldEnd,
          newStart,
          newEnd,
          oldSnippet,
          newSnippet,
        };
      }

      function formatCommentLineBadge(c) {
        const start = c.newStart !== undefined ? c.newStart : c.oldStart;
        const end = c.newEnd !== undefined ? c.newEnd : c.oldEnd;
        if (start === undefined || end === undefined) return '';
        const s = start + 1;
        const e = Math.max(s, end);
        return s === e ? 'L' + s : 'L' + s + '–' + e;
      }

      function syncReviewState() {
        vscode.postMessage({ type: 'reviewStateChanged', reviewState });
        renderReviewDrawer();
        updateReviewBadges();
        if (previewPromptVisible) {
          vscode.postMessage({
            type: 'requestReviewPromptPreview',
            comments: reviewState.comments,
            generalNote: reviewState.generalNote,
          });
        }
      }

      function updateReviewBadges() {
        const unresolved = reviewState.comments.filter((c) => !c.resolved).length;
        if (reviewCountBadge) {
          reviewCountBadge.textContent = String(unresolved);
          reviewCountBadge.classList.toggle('empty', unresolved === 0);
        }
        if (reviewHeaderCount) {
          reviewHeaderCount.textContent = '(' + unresolved + ')';
        }
        document.querySelectorAll('.reviewable-block[data-block-key]').forEach((block) => {
          const key = block.getAttribute('data-block-key');
          const count = reviewState.comments.filter((c) => c.blockKey === key && !c.resolved).length;
          const btn = block.querySelector(':scope > .block-actions .comment-btn');
          if (btn) {
            btn.classList.toggle('has-comments', count > 0);
            btn.textContent = count > 0 ? 'Comment (' + count + ')' : '+ Comment';
          }
        });
      }

      function getBlocksByKey(blockKey) {
        return Array.from(document.querySelectorAll('.reviewable-block')).filter(
          (el) => el.getAttribute('data-block-key') === blockKey
        );
      }

      function openCommentComposer(blockEl, existingCommentId) {
        const meta = getBlockMeta(blockEl);
        let stack = blockEl.querySelector(':scope > .pr-comment-stack');
        if (!stack) {
          stack = document.createElement('div');
          stack.className = 'pr-comment-stack';
          blockEl.appendChild(stack);
        }
        const existingComposer = stack.querySelector('.pr-comment-composer');
        if (existingComposer) {
          const ta = existingComposer.querySelector('textarea');
          if (ta) ta.focus();
          return;
        }

        const editingComment = existingCommentId
          ? reviewState.comments.find((c) => c.id === existingCommentId)
          : null;

        const composer = document.createElement('div');
        composer.className = 'pr-comment-composer';
        composer.innerHTML =
          '<textarea class="pr-comment-textarea" placeholder="Add a PR review comment for the AI agent... (Cmd/Ctrl+Enter to save)"></textarea>' +
          '<div class="pr-composer-footer">' +
            '<span class="pr-composer-hint">' +
              (meta.heading ? escapeHtmlInline(meta.heading) + ' · ' : '') +
              escapeHtmlInline(formatCommentLineBadge(meta) || meta.kind) +
            '</span>' +
            '<div class="pr-composer-btns">' +
              '<button type="button" class="pr-btn" data-composer-cancel>Cancel</button>' +
              '<button type="button" class="pr-btn pr-btn-primary" data-composer-save>' +
                (editingComment ? 'Update Comment' : 'Add Comment') +
              '</button>' +
            '</div>' +
          '</div>';

        const ta = composer.querySelector('textarea');
        if (editingComment) {
          ta.value = editingComment.body;
        }

        const closeComposer = () => {
          composer.remove();
          if (stack && stack.children.length === 0) {
            stack.remove();
          }
        };

        const submitComment = () => {
          const body = ta.value.trim();
          if (!body) {
            closeComposer();
            return;
          }
          if (editingComment) {
            editingComment.body = body;
          } else {
            reviewState.comments.push({
              id: 'cmt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
              blockKey: meta.blockKey,
              changeIndex: meta.changeIndex,
              kind: meta.kind,
              blockTag: meta.blockTag,
              heading: meta.heading,
              oldStart: meta.oldStart,
              oldEnd: meta.oldEnd,
              newStart: meta.newStart,
              newEnd: meta.newEnd,
              oldSnippet: meta.oldSnippet,
              newSnippet: meta.newSnippet,
              body,
              resolved: false,
              createdAt: Date.now(),
            });
          }
          closeComposer();
          renderCommentsForBlockKey(meta.blockKey);
          syncReviewState();
        };

        composer.querySelector('[data-composer-cancel]').addEventListener('click', closeComposer);
        composer.querySelector('[data-composer-save]').addEventListener('click', submitComment);
        ta.addEventListener('keydown', (e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            submitComment();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            closeComposer();
          }
        });

        stack.appendChild(composer);
        ta.focus();
      }

      function renderCommentsForBlockKey(blockKey) {
        const blockComments = reviewState.comments.filter((c) => c.blockKey === blockKey);
        getBlocksByKey(blockKey).forEach((blockEl) => {
          let stack = blockEl.querySelector(':scope > .pr-comment-stack');
          const existingComposer = stack ? stack.querySelector('.pr-comment-composer') : null;
          if (blockComments.length === 0 && !existingComposer) {
            if (stack) stack.remove();
            return;
          }
          if (!stack) {
            stack = document.createElement('div');
            stack.className = 'pr-comment-stack';
            blockEl.appendChild(stack);
          }
          stack.querySelectorAll('.pr-comment-card').forEach((el) => el.remove());

          blockComments.forEach((c) => {
            const card = document.createElement('div');
            card.className = 'pr-comment-card' + (c.resolved ? ' resolved' : '');
            const lineLabel = formatCommentLineBadge(c);
            card.innerHTML =
              '<div class="pr-comment-header">' +
                '<span class="pr-comment-meta">' +
                  '<span class="pr-pill pr-pill-' + escapeHtmlInline(c.kind) + '">' + escapeHtmlInline(c.kind) + '</span>' +
                  (lineLabel ? '<span>' + escapeHtmlInline(lineLabel) + '</span>' : '') +
                  (c.resolved ? '<span class="pr-pill pr-pill-resolved">Resolved</span>' : '') +
                '</span>' +
                '<span class="pr-comment-actions">' +
                  '<button type="button" class="pr-mini-btn" data-cmt-resolve>' + (c.resolved ? 'Reopen' : 'Resolve') + '</button>' +
                  '<button type="button" class="pr-mini-btn" data-cmt-edit>Edit</button>' +
                  '<button type="button" class="pr-mini-btn danger" data-cmt-delete>Delete</button>' +
                '</span>' +
              '</div>' +
              '<div class="pr-comment-body">' + escapeHtmlInline(c.body) + '</div>';

            card.querySelector('[data-cmt-resolve]').addEventListener('click', (e) => {
              e.stopPropagation();
              c.resolved = !c.resolved;
              renderCommentsForBlockKey(blockKey);
              syncReviewState();
            });
            card.querySelector('[data-cmt-edit]').addEventListener('click', (e) => {
              e.stopPropagation();
              openCommentComposer(blockEl, c.id);
            });
            card.querySelector('[data-cmt-delete]').addEventListener('click', (e) => {
              e.stopPropagation();
              reviewState.comments = reviewState.comments.filter((item) => item.id !== c.id);
              renderCommentsForBlockKey(blockKey);
              syncReviewState();
            });

            if (existingComposer) {
              stack.insertBefore(card, existingComposer);
            } else {
              stack.appendChild(card);
            }
          });
        });
      }

      function renderAllInlineComments() {
        const keys = new Set(reviewState.comments.map((c) => c.blockKey));
        keys.forEach((key) => renderCommentsForBlockKey(key));
      }

      function renderReviewDrawer() {
        if (!reviewDrawerList) return;
        if (reviewGeneralNote && reviewGeneralNote.value !== reviewState.generalNote) {
          reviewGeneralNote.value = reviewState.generalNote;
        }
        reviewDrawerList.innerHTML = '';
        if (reviewState.comments.length === 0) {
          reviewDrawerList.innerHTML =
            '<div class="review-list-empty">Hover any block and click <strong>+ Comment</strong> to leave PR-style review notes, then click <strong>Copy Review Prompt</strong> to send them all to your AI agent.</div>';
          return;
        }
        reviewState.comments.forEach((c) => {
          const item = document.createElement('div');
          item.className = 'review-drawer-item' + (c.resolved ? ' resolved' : '');
          const lineLabel = formatCommentLineBadge(c);
          item.innerHTML =
            '<div class="review-drawer-item-top">' +
              '<span>' +
                '<span class="pr-pill pr-pill-' + escapeHtmlInline(c.kind) + '">' + escapeHtmlInline(c.kind) + '</span> ' +
                (lineLabel ? escapeHtmlInline(lineLabel) : '') +
                (c.heading ? ' · ' + escapeHtmlInline(c.heading) : '') +
              '</span>' +
              '<button type="button" class="pr-mini-btn danger" data-drawer-del title="Delete comment">✕</button>' +
            '</div>' +
            '<div class="review-drawer-item-body">' + escapeHtmlInline(c.body) + '</div>';

          item.addEventListener('click', (e) => {
            if (e.target && e.target.closest('[data-drawer-del]')) return;
            const container = getActiveContainer();
            const target = Array.from(container.querySelectorAll('.reviewable-block')).find(
              (el) => el.getAttribute('data-block-key') === c.blockKey
            );
            if (target) {
              clearActiveHighlight();
              target.classList.add('change-active');
              target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          });

          item.querySelector('[data-drawer-del]').addEventListener('click', (e) => {
            e.stopPropagation();
            const key = c.blockKey;
            reviewState.comments = reviewState.comments.filter((x) => x.id !== c.id);
            renderCommentsForBlockKey(key);
            syncReviewState();
          });

          reviewDrawerList.appendChild(item);
        });
      }

      function renderExplainForBlockKey(blockKey) {
        const st = explainStates.get(blockKey);
        getBlocksByKey(blockKey).forEach((blockEl) => {
          let slot = blockEl.querySelector(':scope > .ai-explain-slot');
          if (!st) {
            if (slot) slot.remove();
            return;
          }
          if (!slot) {
            slot = document.createElement('div');
            slot.className = 'ai-explain-slot';
            blockEl.appendChild(slot);
          }

          let bodyHtml = '';
          if (st.status === 'loading') {
            bodyHtml = '<div class="ai-explain-loading">Analyzing diff...</div>';
          } else if (st.status === 'error') {
            bodyHtml =
              '<div class="ai-explain-error">' + escapeHtmlInline(st.error || 'Failed to explain change.') + '</div>' +
              '<div style="margin-top:8px;"><button type="button" class="pr-btn" data-open-ai-settings>Configure AI Settings</button></div>';
          } else {
            bodyHtml = formatSimpleMarkdown(st.text || '');
          }

          const providerTag = st.providerLabel
            ? '<span class="ai-explain-provider">' + escapeHtmlInline(st.providerLabel) + (st.cached ? ' · cached' : '') + '</span>'
            : '';

          slot.innerHTML =
            '<div class="ai-explain-card">' +
              '<div class="ai-explain-header">' +
                '<span class="ai-explain-title">✦ AI Explanation ' + providerTag + '</span>' +
                '<span class="pr-comment-actions">' +
                  (st.status === 'done' ? '<button type="button" class="pr-mini-btn" data-explain-copy>Copy</button>' : '') +
                  '<button type="button" class="pr-mini-btn" data-explain-close>Dismiss</button>' +
                '</span>' +
              '</div>' +
              '<div class="ai-explain-body">' + bodyHtml + '</div>' +
            '</div>';

          const copyBtn = slot.querySelector('[data-explain-copy]');
          if (copyBtn) {
            copyBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              vscode.postMessage({ type: 'copyText', text: st.text || '' });
            });
          }
          const closeBtn = slot.querySelector('[data-explain-close]');
          if (closeBtn) {
            closeBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              explainStates.delete(blockKey);
              renderExplainForBlockKey(blockKey);
            });
          }
          const settingsBtn = slot.querySelector('[data-open-ai-settings]');
          if (settingsBtn) {
            settingsBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              vscode.postMessage({ type: 'openAiSettings' });
            });
          }
        });
      }

      function requestExplainBlock(blockEl) {
        const meta = getBlockMeta(blockEl);
        const existing = explainStates.get(meta.blockKey);
        if (existing && (existing.status === 'loading' || existing.status === 'streaming')) {
          return;
        }
        const requestId = 'exp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
        const st = {
          requestId,
          blockKey: meta.blockKey,
          status: 'loading',
          text: '',
          providerLabel: '',
          cached: false,
          error: '',
        };
        explainStates.set(meta.blockKey, st);
        pendingExplainRequests.set(requestId, st);
        renderExplainForBlockKey(meta.blockKey);

        vscode.postMessage({
          type: 'explainBlock',
          requestId,
          blockKey: meta.blockKey,
          kind: meta.kind,
          blockTag: meta.blockTag,
          heading: meta.heading,
          oldMarkdown: meta.oldSnippet,
          newMarkdown: meta.newSnippet,
        });
      }

      // Attach floating action bar (Comment, Explain, Edit) to every reviewable block
      document.querySelectorAll('.reviewable-block').forEach((block) => {
        const meta = getBlockMeta(block);
        block.setAttribute('data-block-key', meta.blockKey);

        const actions = document.createElement('div');
        actions.className = 'block-actions';

        const commentBtn = document.createElement('button');
        commentBtn.type = 'button';
        commentBtn.className = 'block-action-btn comment-btn';
        commentBtn.title = 'Add a PR review comment on this block';
        commentBtn.textContent = '+ Comment';
        commentBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          openCommentComposer(block);
        });
        actions.appendChild(commentBtn);

        if (meta.kind !== 'equal') {
          const explainBtn = document.createElement('button');
          explainBtn.type = 'button';
          explainBtn.className = 'block-action-btn explain-btn';
          explainBtn.title = 'Explain this change with AI';
          explainBtn.textContent = '✦ Explain';
          explainBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            requestExplainBlock(block);
          });
          actions.appendChild(explainBtn);
        }

        const editableTarget = block.classList.contains('editable-block')
          ? block
          : block.querySelector(':scope > .sbs-right.editable-block');

        if (editableTarget) {
          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'block-action-btn';
          editBtn.title = 'Edit this block directly (Markdown / HTML / Image)';
          editBtn.textContent = 'Edit';
          editBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openBlockEditor(editableTarget);
          });
          actions.appendChild(editBtn);
        }

        block.appendChild(actions);
      });

      // Double-click to edit on Working Tree editable blocks
      document.querySelectorAll('.editable-block[data-src-start][data-src-end]').forEach((block) => {
        block.addEventListener('dblclick', (e) => {
          if (
            e.target &&
            e.target.closest(
              'button, a, .block-editor, .pr-comment-stack, .ai-explain-slot, .block-actions'
            )
          ) {
            return;
          }
          openBlockEditor(block);
        });
      });

      if (btnReview && reviewSidebar) {
        btnReview.addEventListener('click', () => {
          reviewOpen = !reviewOpen;
          reviewSidebar.classList.toggle('hidden', !reviewOpen);
          btnReview.classList.toggle('active', reviewOpen);
          postState();
        });
      }

      if (reviewGeneralNote) {
        reviewGeneralNote.value = reviewState.generalNote || '';
        reviewGeneralNote.addEventListener('input', () => {
          reviewState.generalNote = reviewGeneralNote.value;
          vscode.postMessage({ type: 'reviewStateChanged', reviewState });
          if (previewPromptVisible) {
            vscode.postMessage({
              type: 'requestReviewPromptPreview',
              comments: reviewState.comments,
              generalNote: reviewState.generalNote,
            });
          }
        });
      }

      if (btnCopyReviewPrompt) {
        btnCopyReviewPrompt.addEventListener('click', () => {
          vscode.postMessage({
            type: 'copyReviewPrompt',
            comments: reviewState.comments,
            generalNote: reviewState.generalNote,
          });
        });
      }

      if (btnPreviewReviewPrompt && reviewPromptPreviewBox) {
        btnPreviewReviewPrompt.addEventListener('click', () => {
          previewPromptVisible = !previewPromptVisible;
          reviewPromptPreviewBox.classList.toggle('hidden', !previewPromptVisible);
          btnPreviewReviewPrompt.classList.toggle('active', previewPromptVisible);
          if (previewPromptVisible) {
            vscode.postMessage({
              type: 'requestReviewPromptPreview',
              comments: reviewState.comments,
              generalNote: reviewState.generalNote,
            });
          }
        });
      }

      if (btnReviewClear) {
        btnReviewClear.addEventListener('click', () => {
          if (reviewState.comments.length === 0 && !reviewState.generalNote.trim()) {
            return;
          }
          const oldKeys = Array.from(new Set(reviewState.comments.map((c) => c.blockKey)));
          reviewState.comments = [];
          reviewState.generalNote = '';
          if (reviewGeneralNote) reviewGeneralNote.value = '';
          oldKeys.forEach((k) => renderCommentsForBlockKey(k));
          syncReviewState();
        });
      }

      renderAllInlineComments();
      renderReviewDrawer();
      updateReviewBadges();

      // Insert-between-blocks hover zones for Inline and Side-by-side views
      function createInsertZone(insertLine, label) {
        const zone = document.createElement('div');
        zone.className = 'block-insert-zone';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'block-insert-btn';
        btn.title = 'Insert a new Markdown block here';
        btn.textContent = label || '+ Add block';
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          openBlockEditor(null, {
            startLine: insertLine,
            endLine: insertLine,
            anchorEl: zone,
            position: 'afterend',
          });
        });
        zone.appendChild(btn);
        return zone;
      }

      function attachInsertZones(containerSelector, blockSelector) {
        const container = document.querySelector(containerSelector);
        if (!container) return;
        const blocks = Array.from(container.querySelectorAll(blockSelector));
        let addedTopZone = false;
        blocks.forEach((block) => {
          const startAttr = block.getAttribute('data-src-start');
          const endAttr = block.getAttribute('data-src-end');
          const tag = block.getAttribute('data-block-tag') || '';
          if (startAttr === null || endAttr === null) return;
          const srcStart = Number(startAttr);
          const srcEnd = Number(endAttr);
          if (Number.isNaN(srcStart) || Number.isNaN(srcEnd)) return;

          if (!addedTopZone && tag !== 'frontmatter') {
            block.insertAdjacentElement('beforebegin', createInsertZone(srcStart, '+ Add block above'));
            addedTopZone = true;
          }
          block.insertAdjacentElement('afterend', createInsertZone(srcEnd, '+ Add block'));
        });
      }

      attachInsertZones('#view-inline', ':scope > .reviewable-block[data-src-start][data-src-end]');
      attachInsertZones('#view-sbs .sbs-body', ':scope > .sbs-row[data-src-start][data-src-end]');

      document.querySelectorAll('[data-add-block]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const endLine = currentSourceLines.length;
          openBlockEditor(null, { startLine: endLine, endLine });
        });
      });

      if (btnEditMode) {
        btnEditMode.addEventListener('click', () => {
          editMode = !editMode;
          document.body.classList.toggle('edit-mode', editMode);
          btnEditMode.classList.toggle('active', editMode);
        });
      }

      function getActiveContainer() {
        return currentMode === 'inline' ? viewInline : viewSbs;
      }

      function clearActiveHighlight() {
        document.querySelectorAll('.change-active').forEach((el) => {
          el.classList.remove('change-active');
        });
      }

      function jumpToChange(idx) {
        if (totalChanges === 0) {
          return;
        }
        activeIdx = ((idx % totalChanges) + totalChanges) % totalChanges;
        clearActiveHighlight();
        const container = getActiveContainer();
        const target = container.querySelector('[data-change-idx="' + activeIdx + '"]');
        if (target) {
          target.classList.add('change-active');
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        navCounter.textContent = (activeIdx + 1) + ' / ' + totalChanges;
      }

      function postState() {
        vscode.postMessage({ type: 'stateChanged', mode: currentMode, previewTheme, onlyChanges, tocOpen, reviewOpen });
      }

      function setMode(mode) {
        currentMode = mode;
        const isInline = mode === 'inline';
        viewInline.classList.toggle('hidden', !isInline);
        viewSbs.classList.toggle('hidden', isInline);
        btnInline.classList.toggle('active', isInline);
        btnSbs.classList.toggle('active', !isInline);
        postState();
        if (activeIdx >= 0) {
          jumpToChange(activeIdx);
        }
      }

      if (selectTheme) {
        selectTheme.addEventListener('change', () => {
          previewTheme = selectTheme.value;
          document.body.setAttribute('data-preview-theme', previewTheme);
          postState();
          void renderMermaidDiagrams();
        });
      }

      btnToc.addEventListener('click', () => {
        tocOpen = !tocOpen;
        tocSidebar.classList.toggle('hidden', !tocOpen);
        btnToc.classList.toggle('active', tocOpen);
        postState();
      });

      btnOnlyChanges.addEventListener('click', () => {
        onlyChanges = !onlyChanges;
        document.body.classList.toggle('only-changes', onlyChanges);
        btnOnlyChanges.classList.toggle('active', onlyChanges);
        postState();
      });

      btnRef.addEventListener('click', () => vscode.postMessage({ type: 'selectBaseRef' }));
      btnInline.addEventListener('click', () => setMode('inline'));
      btnSbs.addEventListener('click', () => setMode('side-by-side'));
      btnPrev.addEventListener('click', () => jumpToChange(activeIdx <= 0 ? totalChanges - 1 : activeIdx - 1));
      btnNext.addEventListener('click', () => jumpToChange(activeIdx + 1));
      btnRefresh.addEventListener('click', () => vscode.postMessage({ type: 'refresh' }));

      document.querySelectorAll('[data-toc-id]').forEach((link) => {
        link.addEventListener('click', (e) => {
          e.preventDefault();
          const id = link.getAttribute('data-toc-id');
          if (!id) {
            return;
          }
          const container = getActiveContainer();
          const target = container.querySelector('#' + CSS.escape(id));
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      });

      window.addEventListener('keydown', (e) => {
        if (!zoomModal.classList.contains('hidden')) {
          if (e.key === 'Escape') {
            closeZoomModal();
          } else if (e.key === '+' || e.key === '=') {
            zoomScale = Math.min(4, +(zoomScale + 0.25).toFixed(2));
            updateZoomTransform();
          } else if (e.key === '-') {
            zoomScale = Math.max(0.25, +(zoomScale - 0.25).toFixed(2));
            updateZoomTransform();
          } else if (e.key === '0') {
            zoomScale = 1;
            panX = 0;
            panY = 0;
            updateZoomTransform();
          }
          return;
        }
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
          return;
        }
        if (e.key === 'n' || e.key === 'j') {
          jumpToChange(activeIdx + 1);
        } else if (e.key === 'p' || e.key === 'k') {
          jumpToChange(activeIdx <= 0 ? totalChanges - 1 : activeIdx - 1);
        }
      });

      void renderMermaidDiagrams();
    })();
  </script>
</body>
</html>`;
}
