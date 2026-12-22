import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js';
import katex from 'katex';
import { diffArrays, diffLines } from 'diff';

export interface DiffStats {
  changes: number;
  addedBlocks: number;
  removedBlocks: number;
  modifiedBlocks: number;
}

export interface TocItem {
  id: string;
  level: number;
  text: string;
  hasChanges: boolean;
}

export interface SideBySideRow {
  leftHtml: string;
  rightHtml: string;
  kind: 'equal' | 'added' | 'removed' | 'modified';
  changeIndex?: number;
  headingId?: string;
  isHeading?: boolean;
  sectionIndex?: number;
  headingText?: string;
  blockTag?: string;
  oldSrcStart?: number;
  oldSrcEnd?: number;
  newSrcStart?: number;
  newSrcEnd?: number;
}

export type MermaidViewMode = 'both' | 'diagram' | 'code';

export interface RenderDiffOptions {
  resolveImageSrc?: (src: string) => string;
  resolveOldImageSrc?: (src: string) => string;
  baseRefLabel?: string;
  defaultMermaidView?: MermaidViewMode;
}

export interface RenderedDiffResult {
  inlineHtml: string;
  sideBySideRows: SideBySideRow[];
  toc: TocItem[];
  stats: DiffStats;
  hasChanges: boolean;
  hasMermaid: boolean;
  hasMath: boolean;
}

interface HtmlBlock {
  tag: string;
  html: string;
  text: string;
  mermaidSource?: string;
  srcStart?: number;
  srcEnd?: number;
}

interface InlineToken {
  type: 'tag' | 'text';
  value: string;
}

const VOID_TAGS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

function normalizeNewlines(input: string): string {
  return input.replace(/\r\n/g, '\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function encodeBase64(text: string): string {
  return Buffer.from(text, 'utf8').toString('base64');
}

function decodeBase64(b64: string): string {
  return Buffer.from(b64, 'base64').toString('utf8');
}

function sanitizeRawHtml(html: string, resolveImageSrc?: (src: string) => string): string {
  let safe = html
    .replace(
      /<(script|style|iframe|object|embed|applet|base|meta|link)\b[^>]*>[\s\S]*?<\/\1>/gi,
      ''
    )
    .replace(/<(script|style|iframe|object|embed|applet|base|meta|link)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(\b(?:href|src|action)\s*=\s*["'])\s*(?:javascript|vbscript):/gi, '$1#');

  if (resolveImageSrc) {
    safe = safe.replace(
      /(<(?:img|source)\b[^>]*?\bsrc\s*=\s*)(["'])([^"']+)\2/gi,
      (_match, prefix: string, quote: string, src: string) =>
        `${prefix}${quote}${escapeHtml(resolveImageSrc(src))}${quote}`
    );
  }

  return safe;
}

function registerMathPlugin(md: MarkdownIt, onMath: () => void): void {
  // Display math block: $$ ... $$
  md.block.ruler.after('blockquote', 'math_block', (state, startLine, endLine, silent) => {
    const startPos = state.bMarks[startLine] + state.tShift[startLine];
    const maxPos = state.eMarks[startLine];
    const firstLine = state.src.slice(startPos, maxPos);

    if (!firstLine.startsWith('$$')) {
      return false;
    }

    // Single-line $$ ... $$
    if (firstLine.length > 4 && firstLine.trimEnd().endsWith('$$')) {
      if (silent) {
        return true;
      }
      const content = firstLine.trim().slice(2, -2).trim();
      const token = state.push('math_block', 'div', 0);
      token.block = true;
      token.content = content;
      token.map = [startLine, startLine + 1];
      state.line = startLine + 1;
      return true;
    }

    let nextLine = startLine;
    let found = false;
    while (++nextLine < endLine) {
      const pos = state.bMarks[nextLine] + state.tShift[nextLine];
      const max = state.eMarks[nextLine];
      const line = state.src.slice(pos, max).trim();
      if (line.endsWith('$$')) {
        found = true;
        break;
      }
    }

    if (!found) {
      return false;
    }
    if (silent) {
      return true;
    }

    const lastPos = state.bMarks[nextLine] + state.tShift[nextLine];
    const lastMax = state.eMarks[nextLine];
    const lastLine = state.src.slice(lastPos, lastMax);
    const firstRest = firstLine.slice(2);
    const lastRest = lastLine.replace(/\$\$\s*$/, '');
    const middle = state.getLines(startLine + 1, nextLine, state.tShift[startLine], true);
    const content = [firstRest, middle, lastRest].join('\n').trim();

    const token = state.push('math_block', 'div', 0);
    token.block = true;
    token.content = content;
    token.map = [startLine, nextLine + 1];
    state.line = nextLine + 1;
    return true;
  });

  // Inline math: $...$
  md.inline.ruler.after('escape', 'math_inline', (state, silent) => {
    const src = state.src;
    const pos = state.pos;
    if (src[pos] !== '$' || src[pos + 1] === '$') {
      return false;
    }
    // Avoid matching currency like "$100" when followed by space or newline
    const nextChar = src[pos + 1];
    if (!nextChar || nextChar === ' ' || nextChar === '\t' || nextChar === '\n') {
      return false;
    }

    let end = pos + 1;
    while (end < state.posMax) {
      if (src[end] === '\\') {
        end += 2;
        continue;
      }
      if (src[end] === '$') {
        break;
      }
      if (src[end] === '\n') {
        return false;
      }
      end++;
    }

    if (end >= state.posMax || src[end] !== '$') {
      return false;
    }
    // Closing $ cannot be preceded by space
    if (src[end - 1] === ' ' || src[end - 1] === '\t') {
      return false;
    }

    const content = src.slice(pos + 1, end);
    if (!content.trim()) {
      return false;
    }

    if (!silent) {
      const token = state.push('math_inline', 'span', 0);
      token.content = content;
    }
    state.pos = end + 1;
    return true;
  });

  md.renderer.rules.math_block = (tokens, idx) => {
    onMath();
    const raw = tokens[idx].content;
    const rendered = katex.renderToString(raw, {
      displayMode: true,
      throwOnError: false,
      strict: false,
    });
    return `<div class="md-math-block">${rendered}</div>\n`;
  };

  md.renderer.rules.math_inline = (tokens, idx) => {
    onMath();
    const raw = tokens[idx].content;
    const rendered = katex.renderToString(raw, {
      displayMode: false,
      throwOnError: false,
      strict: false,
    });
    return `<span class="md-math-inline">${rendered}</span>`;
  };
}

function createMarkdownRenderer(
  resolveImageSrc?: (src: string) => string,
  onMath?: () => void
): MarkdownIt {
  const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: false,
    highlight(str: string, lang: string): string {
      const normalizedLang = (lang || '').trim().toLowerCase();
      if (normalizedLang === 'mermaid') {
        const b64 = encodeBase64(str);
        return `<pre class="md-mermaid-raw" data-mermaid-b64="${b64}"><code class="language-mermaid">${escapeHtml(str)}</code></pre>`;
      }
      const langAttr = normalizedLang ? ` data-lang="${escapeHtml(normalizedLang)}"` : '';
      if (normalizedLang && hljs.getLanguage(normalizedLang)) {
        try {
          const highlighted = hljs.highlight(str, {
            language: normalizedLang,
            ignoreIllegals: true,
          }).value;
          return `<pre class="hljs"${langAttr}><code class="language-${escapeHtml(normalizedLang)}">${highlighted}</code></pre>`;
        } catch {
          // Fallback to escaped code
        }
      }
      return `<pre class="hljs"${langAttr}><code>${escapeHtml(str)}</code></pre>`;
    },
  });

  md.renderer.rules.html_block = (tokens, idx) =>
    sanitizeRawHtml(tokens[idx].content, resolveImageSrc);
  md.renderer.rules.html_inline = (tokens, idx) =>
    sanitizeRawHtml(tokens[idx].content, resolveImageSrc);

  registerMathPlugin(md, () => {
    onMath?.();
  });

  if (resolveImageSrc) {
    const defaultImageRender =
      md.renderer.rules.image ||
      ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));

    md.renderer.rules.image = (tokens, idx, options, env, self) => {
      const token = tokens[idx];
      const srcIdx = token.attrIndex('src');
      if (srcIdx >= 0 && token.attrs) {
        const originalSrc = token.attrs[srcIdx][1];
        token.attrs[srcIdx][1] = resolveImageSrc(originalSrc);
      }
      return defaultImageRender(tokens, idx, options, env, self);
    };
  }

  return md;
}

const ALERT_META: Record<string, { label: string; cls: string; icon: string }> = {
  NOTE: {
    label: 'Note',
    cls: 'note',
    icon: '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-6.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM6.5 7.75A.75.75 0 0 1 7.25 7h1a.75.75 0 0 1 .75.75v2.75h.25a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5h.25v-2h-.25a.75.75 0 0 1-.75-.75ZM8 6a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"/></svg>',
  },
  TIP: {
    label: 'Tip',
    cls: 'tip',
    icon: '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M8 1.5c-2.363 0-4 1.69-4 3.75 0 .984.424 1.625.984 2.304l.214.253c.223.264.47.556.673.848.284.411.537.896.621 1.49a.75.75 0 0 1-1.484.211c-.04-.282-.163-.547-.37-.847a8.456 8.456 0 0 0-.542-.68c-.084-.1-.173-.205-.268-.32C3.201 7.75 2.5 6.766 2.5 5.25 2.5 2.31 4.863 0 8 0s5.5 2.31 5.5 5.25c0 1.516-.701 2.5-1.328 3.259-.095.115-.184.22-.268.319-.207.245-.383.453-.541.681-.208.3-.33.565-.37.847a.751.751 0 0 1-1.485-.212c.084-.593.337-1.078.621-1.489.203-.292.45-.584.673-.848.075-.088.147-.173.213-.253.561-.679.985-1.32.985-2.304 0-2.06-1.637-3.75-4-3.75ZM5.75 12h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5ZM6 15.25a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5a.75.75 0 0 1-.75-.75Z"/></svg>',
  },
  IMPORTANT: {
    label: 'Important',
    cls: 'important',
    icon: '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v9.5A1.75 1.75 0 0 1 14.25 13H8.06l-2.573 2.573A1.458 1.458 0 0 1 3 14.543V13H1.75A1.75 1.75 0 0 1 0 11.25Zm1.75-.25a.25.25 0 0 0-.25.25v9.5c0 .138.112.25.25.25h2a.75.75 0 0 1 .75.75v2.19l2.72-2.72a.749.749 0 0 1 .53-.22h6.5a.25.25 0 0 0 .25-.25v-9.5a.25.25 0 0 0-.25-.25Zm7 2.25v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"/></svg>',
  },
  WARNING: {
    label: 'Warning',
    cls: 'warning',
    icon: '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575Zm1.763.707a.25.25 0 0 0-.44 0L1.698 13.132a.25.25 0 0 0 .22.368h12.164a.25.25 0 0 0 .22-.368Zm.53 3.996v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"/></svg>',
  },
  CAUTION: {
    label: 'Caution',
    cls: 'caution',
    icon: '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor"><path d="M4.47.22A.749.749 0 0 1 5 0h6c.199 0 .389.079.53.22l4.25 4.25c.141.14.22.331.22.53v6a.749.749 0 0 1-.22.53l-4.25 4.25A.749.749 0 0 1 11 16H5a.749.749 0 0 1-.53-.22L.22 11.53A.749.749 0 0 1 0 11V5c0-.199.079-.389.22-.53Zm.84 1.28L1.5 5.31v5.38l3.81 3.81h5.38l3.81-3.81V5.31L10.69 1.5ZM8 4a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 4Zm0 8a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"/></svg>',
  },
};

function applyGitHubAlerts(html: string): string {
  return html.replace(
    /<blockquote>\s*<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:<br\s*\/?>|\s*\n)?([\s\S]*?)<\/p>([\s\S]*?)<\/blockquote>/gi,
    (_m, rawType: string, firstBody: string, restBody: string) => {
      const meta = ALERT_META[rawType.toUpperCase()];
      if (!meta) {
        return _m;
      }
      const trimmedFirst = firstBody.trim();
      const bodyParts = [trimmedFirst ? `<p>${trimmedFirst}</p>` : '', restBody.trim()]
        .filter(Boolean)
        .join('\n');
      return `<div class="md-alert md-alert-${meta.cls}"><div class="md-alert-title"><span class="md-alert-icon">${meta.icon}</span>${meta.label}</div><div class="md-alert-body">${bodyParts}</div></div>`;
    }
  );
}

function applyTaskLists(html: string): string {
  return html
    .replace(
      /(<li(?:\s[^>]*)?>\s*(?:<p>)?)\[\s\]\s+/g,
      '$1<input type="checkbox" class="task-checkbox" disabled> '
    )
    .replace(
      /(<li(?:\s[^>]*)?>\s*(?:<p>)?)\[[xX]\]\s+/g,
      '$1<input type="checkbox" class="task-checkbox" disabled checked> '
    );
}

export function splitFrontmatter(markdown: string): {
  frontmatter: string | null;
  body: string;
  bodyStartLine: number;
} {
  const normalized = normalizeNewlines(markdown);
  if (!normalized.startsWith('---\n')) {
    return { frontmatter: null, body: normalized, bodyStartLine: 0 };
  }
  const match = normalized.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!match) {
    return { frontmatter: null, body: normalized, bodyStartLine: 0 };
  }
  const consumed = match[0];
  const bodyStartLine = consumed.endsWith('\n')
    ? consumed.split('\n').length - 1
    : consumed.split('\n').length;
  return {
    frontmatter: match[1],
    body: normalized.slice(consumed.length),
    bodyStartLine,
  };
}

function renderBlocksWithLineMap(
  md: MarkdownIt,
  body: string,
  lineOffset: number
): HtmlBlock[] {
  const env = {};
  const tokens = md.parse(body, env);
  const blocks: HtmlBlock[] = [];

  let i = 0;
  while (i < tokens.length) {
    const startTok = tokens[i];
    let endIdx = i + 1;

    if (startTok.nesting === 1) {
      let depth = 1;
      while (endIdx < tokens.length && depth > 0) {
        depth += tokens[endIdx].nesting;
        endIdx++;
      }
    }

    const slice = tokens.slice(i, endIdx);
    const rawHtml = md.renderer.render(slice, md.options, env);
    const processed = applyGitHubAlerts(applyTaskLists(rawHtml));
    const parsedBlocks = splitTopLevelBlocks(processed);

    const mapStart = startTok.map ? startTok.map[0] + lineOffset : undefined;
    const mapEnd = startTok.map ? startTok.map[1] + lineOffset : undefined;

    for (const b of parsedBlocks) {
      b.srcStart = mapStart;
      b.srcEnd = mapEnd;
      blocks.push(b);
    }

    i = endIdx;
  }

  return blocks;
}

function srcRangeAttrs(start?: number, end?: number): string {
  if (start === undefined || end === undefined) {
    return '';
  }
  return ` data-src-start="${start}" data-src-end="${end}"`;
}

function oldRangeAttrs(start?: number, end?: number): string {
  if (start === undefined || end === undefined) {
    return '';
  }
  return ` data-old-start="${start}" data-old-end="${end}"`;
}

function blockMetaAttrs(
  kind: 'equal' | 'added' | 'removed' | 'modified',
  blockTag?: string,
  heading?: string
): string {
  let attrs = ` data-diff-kind="${kind}"`;
  if (blockTag) {
    attrs += ` data-block-tag="${escapeHtml(blockTag)}"`;
  }
  if (heading) {
    attrs += ` data-heading="${escapeHtml(heading)}"`;
  }
  return attrs;
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitTopLevelBlocks(html: string): HtmlBlock[] {
  const blocks: HtmlBlock[] = [];
  const trimmed = html.trim();
  if (!trimmed) {
    return blocks;
  }

  let i = 0;
  const len = trimmed.length;

  while (i < len) {
    while (i < len && /\s/.test(trimmed[i])) {
      i++;
    }
    if (i >= len) {
      break;
    }

    if (trimmed[i] !== '<') {
      const nextTag = trimmed.indexOf('<', i);
      const end = nextTag === -1 ? len : nextTag;
      const chunk = trimmed.slice(i, end).trim();
      if (chunk) {
        blocks.push({ tag: 'text', html: chunk, text: chunk });
      }
      i = end;
      continue;
    }

    if (trimmed.startsWith('<!--', i)) {
      const endComment = trimmed.indexOf('-->', i + 4);
      i = endComment === -1 ? len : endComment + 3;
      continue;
    }

    const start = i;
    const tagMatch = trimmed.slice(i).match(/^<([a-zA-Z0-9-]+)(?:\s[^>]*)?\/?>/);
    if (!tagMatch) {
      blocks.push({ tag: 'text', html: trimmed.slice(i), text: stripTags(trimmed.slice(i)) });
      break;
    }

    const rootTag = tagMatch[1].toLowerCase();
    const isSelfClosing = tagMatch[0].endsWith('/>') || VOID_TAGS.has(rootTag);
    i += tagMatch[0].length;

    if (isSelfClosing) {
      const blockHtml = trimmed.slice(start, i);
      blocks.push({ tag: rootTag, html: blockHtml, text: stripTags(blockHtml) });
      continue;
    }

    let depth = 1;
    const tagRegex = /<\/?([a-zA-Z0-9-]+)(?:\s[^>]*)?\/?>/g;
    tagRegex.lastIndex = i;
    let m: RegExpExecArray | null;

    while ((m = tagRegex.exec(trimmed)) !== null) {
      const full = m[0];
      const name = m[1].toLowerCase();
      if (full.startsWith('</')) {
        if (name === rootTag) {
          depth--;
          if (depth === 0) {
            i = tagRegex.lastIndex;
            break;
          }
        }
      } else if (!full.endsWith('/>') && !VOID_TAGS.has(name)) {
        if (name === rootTag) {
          depth++;
        }
      }
    }

    if (depth !== 0) {
      i = len;
    }

    const blockHtml = trimmed.slice(start, i);
    const mermaidMatch =
      rootTag === 'pre' ? blockHtml.match(/data-mermaid-b64="([^"]+)"/) : null;

    if (mermaidMatch) {
      const src = decodeBase64(mermaidMatch[1]);
      blocks.push({
        tag: 'mermaid',
        html: blockHtml,
        text: src,
        mermaidSource: src,
      });
    } else {
      blocks.push({ tag: rootTag, html: blockHtml, text: stripTags(blockHtml) });
    }
  }

  return blocks;
}

function tokenizeInlineHtml(html: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const regex = /(<[^>]+>)|([^<]+)/g;
  let m: RegExpExecArray | null;

  while ((m = regex.exec(html)) !== null) {
    if (m[1]) {
      tokens.push({ type: 'tag', value: m[1] });
    } else if (m[2]) {
      const parts = m[2].match(/\s+|[^\s]+/g);
      if (parts) {
        for (const p of parts) {
          tokens.push({ type: 'text', value: p });
        }
      }
    }
  }
  return tokens;
}

function diffInlineFragments(
  oldHtml: string,
  newHtml: string
): { inline: string; left: string; right: string; changed: boolean } {
  if (oldHtml === newHtml) {
    return { inline: newHtml, left: oldHtml, right: newHtml, changed: false };
  }

  const oldTokens = tokenizeInlineHtml(oldHtml);
  const newTokens = tokenizeInlineHtml(newHtml);
  const oldKeys = oldTokens.map((t) => `${t.type}:${t.value}`);
  const newKeys = newTokens.map((t) => `${t.type}:${t.value}`);

  const diffs = diffArrays(oldKeys, newKeys);

  let inlineOut = '';
  let leftOut = '';
  let rightOut = '';

  const wrapTextTokens = (
    keys: string[],
    wrapperTag: 'ins' | 'del',
    className: string,
    keepTags: boolean
  ): string => {
    let result = '';
    let buffer = '';

    const flush = () => {
      if (!buffer) {
        return;
      }
      if (buffer.trim() === '') {
        result += buffer;
      } else {
        result += `<${wrapperTag} class="${className}">${buffer}</${wrapperTag}>`;
      }
      buffer = '';
    };

    for (const key of keys) {
      const colonIdx = key.indexOf(':');
      const type = key.slice(0, colonIdx);
      const value = key.slice(colonIdx + 1);
      if (type === 'tag') {
        flush();
        if (keepTags) {
          result += value;
        }
      } else {
        buffer += value;
      }
    }
    flush();
    return result;
  };

  for (const part of diffs) {
    if (part.added) {
      inlineOut += wrapTextTokens(part.value, 'ins', 'diff-ins', true);
      rightOut += wrapTextTokens(part.value, 'ins', 'diff-ins', true);
    } else if (part.removed) {
      inlineOut += wrapTextTokens(part.value, 'del', 'diff-del', false);
      leftOut += wrapTextTokens(part.value, 'del', 'diff-del', true);
    } else {
      const raw = part.value.map((k) => k.slice(k.indexOf(':') + 1)).join('');
      inlineOut += raw;
      leftOut += raw;
      rightOut += raw;
    }
  }

  return { inline: inlineOut, left: leftOut, right: rightOut, changed: true };
}

function unwrapOuterTag(html: string): { openTag: string; inner: string; closeTag: string } | null {
  const openMatch = html.match(/^(<[a-zA-Z0-9-]+(?:\s[^>]*)?>)([\s\S]*)(<\/[a-zA-Z0-9-]+>)$/);
  if (!openMatch) {
    return null;
  }
  return { openTag: openMatch[1], inner: openMatch[2], closeTag: openMatch[3] };
}

function addClassToTag(openTag: string, className: string): string {
  if (/class="[^"]*"/.test(openTag)) {
    return openTag.replace(/class="([^"]*)"/, `class="$1 ${className}"`);
  }
  return openTag.replace(/>$/, ` class="${className}">`);
}

function injectIdToOpeningTag(html: string, id: string): string {
  return html.replace(/^(<h[1-6])(\s|>)/i, `$1 id="${id}"$2`);
}

function textSimilarity(a: string, b: string): number {
  const wordsA = new Set(a.toLowerCase().split(/\s+/).filter(Boolean));
  const wordsB = new Set(b.toLowerCase().split(/\s+/).filter(Boolean));
  if (wordsA.size === 0 && wordsB.size === 0) {
    return 1;
  }
  if (wordsA.size === 0 || wordsB.size === 0) {
    return 0;
  }
  let intersection = 0;
  for (const w of wordsA) {
    if (wordsB.has(w)) {
      intersection++;
    }
  }
  const union = wordsA.size + wordsB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function isHeading(tag: string): boolean {
  return /^h[1-6]$/.test(tag);
}

function headingLevel(tag: string): number {
  return Number(tag.slice(1));
}

function canPairBlocks(oldBlock: HtmlBlock, newBlock: HtmlBlock, isOneToOne: boolean): boolean {
  const sameKind =
    oldBlock.tag === newBlock.tag || (isHeading(oldBlock.tag) && isHeading(newBlock.tag));
  if (!sameKind) {
    return false;
  }
  if (
    oldBlock.tag === 'table' ||
    oldBlock.tag === 'ul' ||
    oldBlock.tag === 'ol' ||
    oldBlock.tag === 'pre' ||
    oldBlock.tag === 'mermaid'
  ) {
    return true;
  }
  if (isOneToOne) {
    return true;
  }
  return textSimilarity(oldBlock.text, newBlock.text) >= 0.2;
}

function extractElementsByTag(html: string, tagName: string): string[] {
  const results: string[] = [];
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>`, 'gi');
  let m: RegExpExecArray | null;
  let searchFrom = 0;

  while (searchFrom < html.length) {
    regex.lastIndex = searchFrom;
    m = regex.exec(html);
    if (!m) {
      break;
    }
    const start = m.index;
    let depth = 1;
    const scanRegex = new RegExp(`</?${tagName}(?:\\s[^>]*)?>`, 'gi');
    scanRegex.lastIndex = regex.lastIndex;
    let scan: RegExpExecArray | null;
    let end = html.length;

    while ((scan = scanRegex.exec(html)) !== null) {
      if (scan[0].startsWith('</')) {
        depth--;
        if (depth === 0) {
          end = scanRegex.lastIndex;
          break;
        }
      } else {
        depth++;
      }
    }

    results.push(html.slice(start, end));
    searchFrom = end;
  }

  return results;
}

function diffTableRowList(
  oldRows: string[],
  newRows: string[]
): { inlineRows: string[]; leftRows: string[]; rightRows: string[] } {
  const diffs = diffArrays(oldRows, newRows);
  const inlineRows: string[] = [];
  const leftRows: string[] = [];
  const rightRows: string[] = [];

  for (let i = 0; i < diffs.length; i++) {
    const part = diffs[i];
    const next = diffs[i + 1];

    if (part.removed && next && next.added) {
      const pairCount = Math.min(part.value.length, next.value.length);
      for (let k = 0; k < pairCount; k++) {
        const oldRow = part.value[k];
        const newRow = next.value[k];
        const cellTag = oldRow.includes('<th') ? 'th' : 'td';
        const oldCells = extractElementsByTag(oldRow, cellTag);
        const newCells = extractElementsByTag(newRow, cellTag);

        if (oldCells.length === newCells.length && oldCells.length > 0) {
          const inlineCells: string[] = [];
          const leftCells: string[] = [];
          const rightCells: string[] = [];

          for (let c = 0; c < oldCells.length; c++) {
            const oldWrap = unwrapOuterTag(oldCells[c]);
            const newWrap = unwrapOuterTag(newCells[c]);
            if (oldWrap && newWrap) {
              const cellDiff = diffInlineFragments(oldWrap.inner, newWrap.inner);
              const modClass = cellDiff.changed ? 'diff-cell-mod' : '';
              inlineCells.push(
                `${modClass ? addClassToTag(newWrap.openTag, modClass) : newWrap.openTag}${cellDiff.inline}${newWrap.closeTag}`
              );
              leftCells.push(
                `${modClass ? addClassToTag(oldWrap.openTag, 'diff-cell-del') : oldWrap.openTag}${cellDiff.left}${oldWrap.closeTag}`
              );
              rightCells.push(
                `${modClass ? addClassToTag(newWrap.openTag, 'diff-cell-ins') : newWrap.openTag}${cellDiff.right}${newWrap.closeTag}`
              );
            } else {
              inlineCells.push(newCells[c]);
              leftCells.push(oldCells[c]);
              rightCells.push(newCells[c]);
            }
          }

          inlineRows.push(`<tr class="diff-row-mod">${inlineCells.join('')}</tr>`);
          leftRows.push(`<tr class="diff-row-mod">${leftCells.join('')}</tr>`);
          rightRows.push(`<tr class="diff-row-mod">${rightCells.join('')}</tr>`);
        } else {
          inlineRows.push(oldRow.replace('<tr', '<tr class="diff-row-del"'));
          inlineRows.push(newRow.replace('<tr', '<tr class="diff-row-ins"'));
          leftRows.push(oldRow.replace('<tr', '<tr class="diff-row-del"'));
          rightRows.push(newRow.replace('<tr', '<tr class="diff-row-ins"'));
        }
      }

      for (let k = pairCount; k < part.value.length; k++) {
        const delRow = part.value[k].replace('<tr', '<tr class="diff-row-del"');
        inlineRows.push(delRow);
        leftRows.push(delRow);
      }
      for (let k = pairCount; k < next.value.length; k++) {
        const insRow = next.value[k].replace('<tr', '<tr class="diff-row-ins"');
        inlineRows.push(insRow);
        rightRows.push(insRow);
      }

      i++;
    } else if (part.removed) {
      for (const row of part.value) {
        const delRow = row.replace('<tr', '<tr class="diff-row-del"');
        inlineRows.push(delRow);
        leftRows.push(delRow);
      }
    } else if (part.added) {
      for (const row of part.value) {
        const insRow = row.replace('<tr', '<tr class="diff-row-ins"');
        inlineRows.push(insRow);
        rightRows.push(insRow);
      }
    } else {
      for (const row of part.value) {
        inlineRows.push(row);
        leftRows.push(row);
        rightRows.push(row);
      }
    }
  }

  return { inlineRows, leftRows, rightRows };
}

function diffTableBlocks(
  oldTableHtml: string,
  newTableHtml: string
): { inline: string; left: string; right: string } {
  const oldThead = extractElementsByTag(oldTableHtml, 'thead')[0] ?? '';
  const newThead = extractElementsByTag(newTableHtml, 'thead')[0] ?? '';
  const oldTbody = extractElementsByTag(oldTableHtml, 'tbody')[0] ?? oldTableHtml;
  const newTbody = extractElementsByTag(newTableHtml, 'tbody')[0] ?? newTableHtml;

  const headDiff = diffTableRowList(
    extractElementsByTag(oldThead, 'tr'),
    extractElementsByTag(newThead, 'tr')
  );
  const bodyDiff = diffTableRowList(
    extractElementsByTag(oldTbody, 'tr'),
    extractElementsByTag(newTbody, 'tr')
  );

  const wrapSection = (tag: 'thead' | 'tbody', rows: string[]) =>
    rows.length > 0 ? `<${tag}>${rows.join('')}</${tag}>` : '';

  return {
    inline: `<table>${wrapSection('thead', headDiff.inlineRows)}${wrapSection('tbody', bodyDiff.inlineRows)}</table>`,
    left: `<table>${wrapSection('thead', headDiff.leftRows)}${wrapSection('tbody', bodyDiff.leftRows)}</table>`,
    right: `<table>${wrapSection('thead', headDiff.rightRows)}${wrapSection('tbody', bodyDiff.rightRows)}</table>`,
  };
}

function diffListBlocks(
  oldListHtml: string,
  newListHtml: string
): { inline: string; left: string; right: string } {
  const oldWrap = unwrapOuterTag(oldListHtml);
  const newWrap = unwrapOuterTag(newListHtml);
  if (!oldWrap || !newWrap) {
    const fallback = diffInlineFragments(oldListHtml, newListHtml);
    return { inline: fallback.inline, left: fallback.left, right: fallback.right };
  }

  const oldItems = splitTopLevelBlocks(oldWrap.inner).map((b) => b.html);
  const newItems = splitTopLevelBlocks(newWrap.inner).map((b) => b.html);
  const diffs = diffArrays(oldItems, newItems);

  const inlineItems: string[] = [];
  const leftItems: string[] = [];
  const rightItems: string[] = [];

  for (let i = 0; i < diffs.length; i++) {
    const part = diffs[i];
    const next = diffs[i + 1];

    if (part.removed && next && next.added) {
      const pairCount = Math.min(part.value.length, next.value.length);
      for (let k = 0; k < pairCount; k++) {
        const oldLi = unwrapOuterTag(part.value[k]);
        const newLi = unwrapOuterTag(next.value[k]);
        if (oldLi && newLi) {
          const itemDiff = diffInlineFragments(oldLi.inner, newLi.inner);
          inlineItems.push(
            `${addClassToTag(newLi.openTag, 'diff-li-mod')}${itemDiff.inline}${newLi.closeTag}`
          );
          leftItems.push(
            `${addClassToTag(oldLi.openTag, 'diff-li-del')}${itemDiff.left}${oldLi.closeTag}`
          );
          rightItems.push(
            `${addClassToTag(newLi.openTag, 'diff-li-ins')}${itemDiff.right}${newLi.closeTag}`
          );
        } else {
          inlineItems.push(part.value[k], next.value[k]);
          leftItems.push(part.value[k]);
          rightItems.push(next.value[k]);
        }
      }
      for (let k = pairCount; k < part.value.length; k++) {
        const delLi = part.value[k].replace('<li', '<li class="diff-li-del"');
        inlineItems.push(delLi);
        leftItems.push(delLi);
      }
      for (let k = pairCount; k < next.value.length; k++) {
        const insLi = next.value[k].replace('<li', '<li class="diff-li-ins"');
        inlineItems.push(insLi);
        rightItems.push(insLi);
      }
      i++;
    } else if (part.removed) {
      for (const item of part.value) {
        const delLi = item.replace('<li', '<li class="diff-li-del"');
        inlineItems.push(delLi);
        leftItems.push(delLi);
      }
    } else if (part.added) {
      for (const item of part.value) {
        const insLi = item.replace('<li', '<li class="diff-li-ins"');
        inlineItems.push(insLi);
        rightItems.push(insLi);
      }
    } else {
      for (const item of part.value) {
        inlineItems.push(item);
        leftItems.push(item);
        rightItems.push(item);
      }
    }
  }

  return {
    inline: `${newWrap.openTag}${inlineItems.join('')}${newWrap.closeTag}`,
    left: `${oldWrap.openTag}${leftItems.join('')}${oldWrap.closeTag}`,
    right: `${newWrap.openTag}${rightItems.join('')}${newWrap.closeTag}`,
  };
}

function diffCodeBlocks(
  oldPreHtml: string,
  newPreHtml: string
): { inline: string; left: string; right: string } {
  const extractPlainCode = (preHtml: string): string => {
    const m = preHtml.match(/^<pre(?:\s[^>]*)?><code(?:\s[^>]*)?>([\s\S]*)<\/code><\/pre>$/);
    const inner = m ? m[1] : preHtml;
    return inner.replace(/<[^>]+>/g, '');
  };

  const oldCode = extractPlainCode(oldPreHtml);
  const newCode = extractPlainCode(newPreHtml);
  const lineDiffs = diffLines(oldCode, newCode);

  let inlineCode = '';
  let leftCode = '';
  let rightCode = '';

  for (const part of lineDiffs) {
    if (part.added) {
      inlineCode += `<span class="diff-code-ins">${part.value}</span>`;
      rightCode += `<span class="diff-code-ins">${part.value}</span>`;
    } else if (part.removed) {
      inlineCode += `<span class="diff-code-del">${part.value}</span>`;
      leftCode += `<span class="diff-code-del">${part.value}</span>`;
    } else {
      inlineCode += part.value;
      leftCode += part.value;
      rightCode += part.value;
    }
  }

  return {
    inline: `<pre class="hljs"><code>${inlineCode}</code></pre>`,
    left: `<pre class="hljs"><code>${leftCode}</code></pre>`,
    right: `<pre class="hljs"><code>${rightCode}</code></pre>`,
  };
}

const ZOOM_ICON_SVG =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>';

function renderMermaidSingle(
  src: string,
  status: 'equal' | 'added' | 'removed'
): string {
  const b64 = encodeBase64(src);
  const escaped = escapeHtml(src);
  const label =
    status === 'added'
      ? 'Mermaid · Added'
      : status === 'removed'
        ? 'Mermaid · Removed'
        : 'Mermaid';
  const codeSpan =
    status === 'added'
      ? `<span class="diff-code-ins">${escaped}</span>`
      : status === 'removed'
        ? `<span class="diff-code-del">${escaped}</span>`
        : escaped;

  return `<div class="mermaid-card mermaid-${status}" data-mermaid-view="diagram">
    <div class="mermaid-card-bar">
      <span class="mermaid-label">${label}</span>
      <div class="mermaid-actions">
        <div class="segmented mermaid-mode-group">
          <button type="button" class="mermaid-view-btn active" data-mermaid-view-btn="diagram">Diagram</button>
          <button type="button" class="mermaid-view-btn" data-mermaid-view-btn="code">Code</button>
          <button type="button" class="mermaid-view-btn" data-mermaid-view-btn="both">Both</button>
        </div>
        <button type="button" class="icon-btn mermaid-zoom-btn" data-mermaid-zoom="single" data-zoom-title="${escapeHtml(label)}" title="Zoom diagram">${ZOOM_ICON_SVG}<span>Zoom</span></button>
      </div>
    </div>
    <div class="mermaid-visual">
      <div class="mermaid-render" data-mermaid-b64="${b64}"></div>
    </div>
    <div class="mermaid-source hidden">
      <pre class="hljs"><code>${codeSpan}</code></pre>
    </div>
  </div>`;
}

function diffMermaidBlocks(
  oldSrc: string,
  newSrc: string,
  baseRefLabel: string,
  defaultView: MermaidViewMode = 'both'
): { inline: string; left: string; right: string } {
  const oldB64 = encodeBase64(oldSrc);
  const newB64 = encodeBase64(newSrc);
  const lineDiffs = diffLines(oldSrc, newSrc);

  let inlineSource = '';
  let leftSource = '';
  let rightSource = '';

  for (const part of lineDiffs) {
    const escaped = escapeHtml(part.value);
    if (part.added) {
      inlineSource += `<span class="diff-code-ins">${escaped}</span>`;
      rightSource += `<span class="diff-code-ins">${escaped}</span>`;
    } else if (part.removed) {
      inlineSource += `<span class="diff-code-del">${escaped}</span>`;
      leftSource += `<span class="diff-code-del">${escaped}</span>`;
    } else {
      inlineSource += escaped;
      leftSource += escaped;
      rightSource += escaped;
    }
  }

  const safeRef = escapeHtml(baseRefLabel);
  const pairId = `mp-${encodeBase64(oldSrc.slice(0, 16) + newSrc.slice(0, 16)).replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}`;
  const visualHidden = defaultView === 'code' ? ' hidden' : '';
  const sourceHidden = defaultView === 'diagram' ? ' hidden' : '';
  const modeButtons = `<div class="segmented mermaid-mode-group">
          <button type="button" class="mermaid-view-btn${defaultView === 'diagram' ? ' active' : ''}" data-mermaid-view-btn="diagram">Diagram</button>
          <button type="button" class="mermaid-view-btn${defaultView === 'code' ? ' active' : ''}" data-mermaid-view-btn="code">Code</button>
          <button type="button" class="mermaid-view-btn${defaultView === 'both' ? ' active' : ''}" data-mermaid-view-btn="both">Both</button>
        </div>`;

  const inline = `<div class="mermaid-card mermaid-modified" data-mermaid-view="${defaultView}" data-mermaid-pair="${pairId}">
    <div class="mermaid-card-bar">
      <span class="mermaid-label">Mermaid · Modified</span>
      <div class="mermaid-actions">
        ${modeButtons}
        <button type="button" class="icon-btn mermaid-zoom-btn" data-mermaid-zoom="compare" data-zoom-title="Mermaid (${safeRef} vs Working Tree)" title="Zoom diagram comparison">${ZOOM_ICON_SVG}<span>Zoom</span></button>
      </div>
    </div>
    <div class="mermaid-visual mermaid-compare${visualHidden}">
      <div class="mermaid-pane mermaid-pane-old">
        <div class="mermaid-pane-title"><span class="dot dot-del"></span>${safeRef}</div>
        <div class="mermaid-render" data-mermaid-b64="${oldB64}"></div>
      </div>
      <div class="mermaid-pane mermaid-pane-new">
        <div class="mermaid-pane-title"><span class="dot dot-ins"></span>Working Tree</div>
        <div class="mermaid-render" data-mermaid-b64="${newB64}"></div>
      </div>
    </div>
    <div class="mermaid-source${sourceHidden}">
      <pre class="hljs"><code>${inlineSource}</code></pre>
    </div>
  </div>`;

  const left = `<div class="mermaid-card mermaid-modified" data-mermaid-view="${defaultView}" data-mermaid-pair="${pairId}">
    <div class="mermaid-card-bar">
      <span class="mermaid-label">Mermaid · ${safeRef}</span>
      <div class="mermaid-actions">
        ${modeButtons}
        <button type="button" class="icon-btn mermaid-zoom-btn" data-mermaid-zoom="single" data-zoom-title="Mermaid (${safeRef})" title="Zoom diagram">${ZOOM_ICON_SVG}<span>Zoom</span></button>
      </div>
    </div>
    <div class="mermaid-visual${visualHidden}">
      <div class="mermaid-render" data-mermaid-b64="${oldB64}"></div>
    </div>
    <div class="mermaid-source${sourceHidden}">
      <pre class="hljs"><code>${leftSource}</code></pre>
    </div>
  </div>`;

  const right = `<div class="mermaid-card mermaid-modified" data-mermaid-view="${defaultView}" data-mermaid-pair="${pairId}">
    <div class="mermaid-card-bar">
      <span class="mermaid-label">Mermaid · Working Tree</span>
      <div class="mermaid-actions">
        ${modeButtons}
        <button type="button" class="icon-btn mermaid-zoom-btn" data-mermaid-zoom="single" data-zoom-title="Mermaid (Working Tree)" title="Zoom diagram">${ZOOM_ICON_SVG}<span>Zoom</span></button>
      </div>
    </div>
    <div class="mermaid-visual${visualHidden}">
      <div class="mermaid-render" data-mermaid-b64="${newB64}"></div>
    </div>
    <div class="mermaid-source${sourceHidden}">
      <pre class="hljs"><code>${rightSource}</code></pre>
    </div>
  </div>`;

  return { inline, left, right };
}

function diffPairedBlocks(
  oldBlock: HtmlBlock,
  newBlock: HtmlBlock,
  baseRefLabel: string,
  defaultMermaidView: MermaidViewMode
): { inline: string; left: string; right: string } {
  if (oldBlock.tag === 'mermaid' && newBlock.tag === 'mermaid') {
    return diffMermaidBlocks(
      oldBlock.mermaidSource ?? '',
      newBlock.mermaidSource ?? '',
      baseRefLabel,
      defaultMermaidView
    );
  }
  if (oldBlock.tag === 'table' && newBlock.tag === 'table') {
    return diffTableBlocks(oldBlock.html, newBlock.html);
  }
  if (
    (oldBlock.tag === 'ul' && newBlock.tag === 'ul') ||
    (oldBlock.tag === 'ol' && newBlock.tag === 'ol')
  ) {
    return diffListBlocks(oldBlock.html, newBlock.html);
  }
  if (oldBlock.tag === 'pre' && newBlock.tag === 'pre') {
    return diffCodeBlocks(oldBlock.html, newBlock.html);
  }

  const oldWrap = unwrapOuterTag(oldBlock.html);
  const newWrap = unwrapOuterTag(newBlock.html);
  if (oldWrap && newWrap) {
    const innerDiff = diffInlineFragments(oldWrap.inner, newWrap.inner);
    return {
      inline: `${newWrap.openTag}${innerDiff.inline}${newWrap.closeTag}`,
      left: `${oldWrap.openTag}${innerDiff.left}${oldWrap.closeTag}`,
      right: `${newWrap.openTag}${innerDiff.right}${newWrap.closeTag}`,
    };
  }

  const fallback = diffInlineFragments(oldBlock.html, newBlock.html);
  return { inline: fallback.inline, left: fallback.left, right: fallback.right };
}

function parseSimpleFrontmatter(fm: string): Map<string, string> | null {
  const map = new Map<string, string>();
  const lines = fm.split('\n').filter((l) => l.trim() !== '');
  for (const line of lines) {
    const match = line.match(/^([a-zA-Z0-9_.-]+):\s*(.*)$/);
    if (!match) {
      return null;
    }
    map.set(match[1], match[2]);
  }
  return map;
}

function renderFrontmatterDiff(
  oldFm: string | null,
  newFm: string | null,
  nextChangeIdx: () => number
): { inlineHtml: string; row: SideBySideRow | null; changed: boolean } {
  if (oldFm === null && newFm === null) {
    return { inlineHtml: '', row: null, changed: false };
  }

  const oldText = oldFm ?? '';
  const newText = newFm ?? '';
  const changed = oldText !== newText;
  const changeIndex = changed ? nextChangeIdx() : undefined;

  const oldMap = oldFm !== null ? parseSimpleFrontmatter(oldFm) : new Map<string, string>();
  const newMap = newFm !== null ? parseSimpleFrontmatter(newFm) : new Map<string, string>();

  if (oldMap && newMap) {
    const allKeys: string[] = [];
    for (const k of oldMap.keys()) {
      allKeys.push(k);
    }
    for (const k of newMap.keys()) {
      if (!oldMap.has(k)) {
        allKeys.push(k);
      }
    }

    const inlineRows: string[] = [];
    const leftRows: string[] = [];
    const rightRows: string[] = [];

    for (const key of allKeys) {
      const oldVal = oldMap.get(key);
      const newVal = newMap.get(key);
      const safeKey = escapeHtml(key);

      if (oldVal === newVal) {
        const safeVal = escapeHtml(newVal ?? '');
        const tr = `<tr><td class="fm-key">${safeKey}</td><td class="fm-val">${safeVal}</td></tr>`;
        inlineRows.push(tr);
        leftRows.push(tr);
        rightRows.push(tr);
      } else if (oldVal === undefined && newVal !== undefined) {
        const safeVal = escapeHtml(newVal);
        inlineRows.push(
          `<tr class="fm-row-ins"><td class="fm-key">${safeKey}</td><td class="fm-val"><ins class="diff-ins">${safeVal}</ins></td></tr>`
        );
        rightRows.push(
          `<tr class="fm-row-ins"><td class="fm-key">${safeKey}</td><td class="fm-val"><ins class="diff-ins">${safeVal}</ins></td></tr>`
        );
      } else if (oldVal !== undefined && newVal === undefined) {
        const safeVal = escapeHtml(oldVal);
        inlineRows.push(
          `<tr class="fm-row-del"><td class="fm-key">${safeKey}</td><td class="fm-val"><del class="diff-del">${safeVal}</del></td></tr>`
        );
        leftRows.push(
          `<tr class="fm-row-del"><td class="fm-key">${safeKey}</td><td class="fm-val"><del class="diff-del">${safeVal}</del></td></tr>`
        );
      } else {
        const valDiff = diffInlineFragments(escapeHtml(oldVal ?? ''), escapeHtml(newVal ?? ''));
        inlineRows.push(
          `<tr class="fm-row-mod"><td class="fm-key">${safeKey}</td><td class="fm-val">${valDiff.inline}</td></tr>`
        );
        leftRows.push(
          `<tr class="fm-row-del"><td class="fm-key">${safeKey}</td><td class="fm-val">${valDiff.left}</td></tr>`
        );
        rightRows.push(
          `<tr class="fm-row-ins"><td class="fm-key">${safeKey}</td><td class="fm-val">${valDiff.right}</td></tr>`
        );
      }
    }

    const wrapTable = (rows: string[], open: boolean, title: string, extraClass: string, attr = '') =>
      `<details class="md-frontmatter${extraClass}"${open ? ' open' : ''}${attr}><summary>${title}</summary><table class="fm-table"><tbody>${rows.join('')}</tbody></table></details>`;

    if (!changed) {
      const block = wrapTable(inlineRows, false, 'Frontmatter', ' diff-equal');
      return {
        inlineHtml: block,
        row: { leftHtml: block, rightHtml: block, kind: 'equal' },
        changed: false,
      };
    }

    const attr = ` data-change-idx="${changeIndex}"`;
    const inlineHtml = wrapTable(inlineRows, true, 'Frontmatter · Changed', ' fm-changed', attr);
    const leftHtml = oldFm !== null ? wrapTable(leftRows, true, 'Frontmatter', '') : '';
    const rightHtml = newFm !== null ? wrapTable(rightRows, true, 'Frontmatter', '') : '';
    const kind: SideBySideRow['kind'] =
      oldFm === null ? 'added' : newFm === null ? 'removed' : 'modified';

    return {
      inlineHtml,
      row: { leftHtml, rightHtml, kind, changeIndex },
      changed: true,
    };
  }

  if (!changed) {
    const escaped = escapeHtml(newText);
    const block = `<details class="md-frontmatter diff-equal"><summary>Frontmatter</summary><pre class="md-fm-code">${escaped}</pre></details>`;
    return {
      inlineHtml: block,
      row: { leftHtml: block, rightHtml: block, kind: 'equal' },
      changed: false,
    };
  }

  const diffs = diffLines(oldText, newText);
  let inlineLines = '';
  let leftLines = '';
  let rightLines = '';

  for (const part of diffs) {
    const escaped = escapeHtml(part.value);
    if (part.added) {
      inlineLines += `<span class="diff-code-ins">${escaped}</span>`;
      rightLines += `<span class="diff-code-ins">${escaped}</span>`;
    } else if (part.removed) {
      inlineLines += `<span class="diff-code-del">${escaped}</span>`;
      leftLines += `<span class="diff-code-del">${escaped}</span>`;
    } else {
      inlineLines += escaped;
      leftLines += escaped;
      rightLines += escaped;
    }
  }

  const attr = ` data-change-idx="${changeIndex}"`;
  const inlineHtml = `<details class="md-frontmatter fm-changed" open${attr}><summary>Frontmatter · Changed</summary><pre class="md-fm-code">${inlineLines}</pre></details>`;
  const leftHtml =
    oldFm !== null
      ? `<details class="md-frontmatter" open><summary>Frontmatter</summary><pre class="md-fm-code">${leftLines}</pre></details>`
      : '';
  const rightHtml =
    newFm !== null
      ? `<details class="md-frontmatter" open><summary>Frontmatter</summary><pre class="md-fm-code">${rightLines}</pre></details>`
      : '';

  const kind: SideBySideRow['kind'] =
    oldFm === null ? 'added' : newFm === null ? 'removed' : 'modified';

  return {
    inlineHtml,
    row: { leftHtml, rightHtml, kind, changeIndex },
    changed: true,
  };
}

export function renderMarkdownFragment(
  markdown: string,
  options: { resolveImageSrc?: (src: string) => string } = {}
): { html: string; hasMermaid: boolean; hasMath: boolean } {
  let hasMath = false;
  let hasMermaid = false;
  const md = createMarkdownRenderer(options.resolveImageSrc, () => {
    hasMath = true;
  });

  const split = splitFrontmatter(markdown);
  const parts: string[] = [];

  if (split.frontmatter !== null) {
    const fmHtml = renderFrontmatterDiff(split.frontmatter, split.frontmatter, () => 0);
    if (fmHtml.inlineHtml) {
      parts.push(fmHtml.inlineHtml);
    }
  }

  const blocks = renderBlocksWithLineMap(md, split.body, split.bodyStartLine);
  for (const b of blocks) {
    if (b.tag === 'mermaid') {
      hasMermaid = true;
      parts.push(renderMermaidSingle(b.mermaidSource ?? '', 'equal'));
    } else {
      parts.push(b.html);
    }
  }

  return {
    html: parts.join('\n'),
    hasMermaid,
    hasMath,
  };
}

export function renderMarkdownDiff(
  oldMarkdown: string,
  newMarkdown: string,
  options: RenderDiffOptions = {}
): RenderedDiffResult {
  const baseRefLabel = options.baseRefLabel ?? 'HEAD';
  const defaultMermaidView = options.defaultMermaidView ?? 'both';
  let hasMath = false;
  const oldMd = createMarkdownRenderer(options.resolveOldImageSrc ?? options.resolveImageSrc, () => {
    hasMath = true;
  });
  const newMd = createMarkdownRenderer(options.resolveImageSrc, () => {
    hasMath = true;
  });

  const oldSplit = splitFrontmatter(oldMarkdown);
  const newSplit = splitFrontmatter(newMarkdown);

  const stats: DiffStats = {
    changes: 0,
    addedBlocks: 0,
    removedBlocks: 0,
    modifiedBlocks: 0,
  };

  let changeCounter = 0;
  let hasMermaid = false;

  const nextChangeIdx = () => {
    const idx = changeCounter++;
    stats.changes = changeCounter;
    return idx;
  };

  const toc: TocItem[] = [];
  const inlineEntries: Array<{
    html: string;
    sectionIndex?: number;
    isEqualHeading?: boolean;
    srcStart?: number;
    srcEnd?: number;
    oldSrcStart?: number;
    oldSrcEnd?: number;
    blockTag?: string;
    headingText?: string;
  }> = [];
  const sideBySideRows: SideBySideRow[] = [];

  const getCurrentHeadingText = (sectionIndex: number | undefined): string | undefined =>
    sectionIndex !== undefined ? toc[sectionIndex]?.text : undefined;

  const markSectionChanged = (sectionIndex: number | undefined) => {
    if (sectionIndex === undefined || sectionIndex < 0) {
      return;
    }
    const item = toc[sectionIndex];
    if (!item) {
      return;
    }
    item.hasChanges = true;
    let currentLevel = item.level;
    for (let j = sectionIndex - 1; j >= 0 && currentLevel > 1; j--) {
      if (toc[j].level < currentLevel) {
        toc[j].hasChanges = true;
        currentLevel = toc[j].level;
      }
    }
  };

  const registerHeading = (block: HtmlBlock, changed: boolean): { id?: string; sectionIndex?: number } => {
    if (!isHeading(block.tag)) {
      return {};
    }
    const lvl = headingLevel(block.tag);
    if (lvl > 4) {
      return {};
    }
    const idx = toc.length;
    const id = `md-h-${idx}`;
    toc.push({ id, level: lvl, text: block.text, hasChanges: changed });
    if (changed) {
      markSectionChanged(idx);
    }
    return { id, sectionIndex: idx };
  };

  const fmDiff = renderFrontmatterDiff(oldSplit.frontmatter, newSplit.frontmatter, nextChangeIdx);
  const fmOldStart = oldSplit.frontmatter !== null ? 0 : undefined;
  const fmOldEnd = oldSplit.frontmatter !== null ? oldSplit.bodyStartLine : undefined;
  const fmSrcStart = newSplit.frontmatter !== null ? 0 : undefined;
  const fmSrcEnd = newSplit.frontmatter !== null ? newSplit.bodyStartLine : undefined;
  const fmKind = fmDiff.row?.kind ?? 'equal';
  if (fmDiff.inlineHtml) {
    const fmEditCls =
      fmSrcStart !== undefined && fmSrcEnd !== undefined ? ' editable-block' : '';
    const fmChangeAttr =
      fmDiff.row?.changeIndex !== undefined ? ` data-change-idx="${fmDiff.row.changeIndex}"` : '';
    const fmWrapped = `<div class="reviewable-block${fmEditCls}"${fmChangeAttr}${srcRangeAttrs(fmSrcStart, fmSrcEnd)}${oldRangeAttrs(fmOldStart, fmOldEnd)}${blockMetaAttrs(fmKind, 'frontmatter', 'Frontmatter')}>${fmDiff.inlineHtml}</div>`;
    inlineEntries.push({ html: fmWrapped });
  }
  if (fmDiff.row) {
    fmDiff.row.oldSrcStart = fmOldStart;
    fmDiff.row.oldSrcEnd = fmOldEnd;
    fmDiff.row.newSrcStart = fmSrcStart;
    fmDiff.row.newSrcEnd = fmSrcEnd;
    fmDiff.row.blockTag = 'frontmatter';
    fmDiff.row.headingText = 'Frontmatter';
    sideBySideRows.push(fmDiff.row);
    if (fmDiff.changed) {
      if (fmDiff.row.kind === 'added') {
        stats.addedBlocks++;
      } else if (fmDiff.row.kind === 'removed') {
        stats.removedBlocks++;
      } else {
        stats.modifiedBlocks++;
      }
    }
  }

  const oldBlocks = renderBlocksWithLineMap(oldMd, oldSplit.body, oldSplit.bodyStartLine);
  const newBlocks = renderBlocksWithLineMap(newMd, newSplit.body, newSplit.bodyStartLine);

  const blockDiffs = diffArrays(
    oldBlocks.map((b) => b.html),
    newBlocks.map((b) => b.html)
  );

  let oldCursor = 0;
  let newCursor = 0;
  let currentSectionIndex: number | undefined = undefined;

  const renderBlockHtml = (block: HtmlBlock, status: 'equal' | 'added' | 'removed'): string => {
    if (block.tag === 'mermaid') {
      hasMermaid = true;
      return renderMermaidSingle(block.mermaidSource ?? '', status);
    }
    return block.html;
  };

  for (let i = 0; i < blockDiffs.length; i++) {
    const part = blockDiffs[i];
    const next = blockDiffs[i + 1];

    if (part.removed && next && next.added) {
      const removedSlice = oldBlocks.slice(oldCursor, oldCursor + part.value.length);
      const addedSlice = newBlocks.slice(newCursor, newCursor + next.value.length);
      oldCursor += part.value.length;
      newCursor += next.value.length;

      const usedAdded = new Set<number>();
      const isOneToOne = removedSlice.length === 1 && addedSlice.length === 1;

      for (let r = 0; r < removedSlice.length; r++) {
        const oldB = removedSlice[r];
        let bestIdx = -1;
        let bestScore = -1;

        for (let a = 0; a < addedSlice.length; a++) {
          if (usedAdded.has(a)) {
            continue;
          }
          const newB = addedSlice[a];
          if (!canPairBlocks(oldB, newB, isOneToOne)) {
            continue;
          }
          const score = textSimilarity(oldB.text, newB.text);
          if (score > bestScore) {
            bestScore = score;
            bestIdx = a;
          }
        }

        if (bestIdx !== -1) {
          usedAdded.add(bestIdx);
          const newB = addedSlice[bestIdx];
          if (oldB.tag === 'mermaid' || newB.tag === 'mermaid') {
            hasMermaid = true;
          }
          const idx = nextChangeIdx();
          stats.modifiedBlocks++;
          const headingInfo = registerHeading(newB, true);
          if (headingInfo.sectionIndex !== undefined) {
            currentSectionIndex = headingInfo.sectionIndex;
          } else {
            markSectionChanged(currentSectionIndex);
          }

          const paired = diffPairedBlocks(oldB, newB, baseRefLabel, defaultMermaidView);
          const inlineBody = headingInfo.id
            ? injectIdToOpeningTag(paired.inline, headingInfo.id)
            : paired.inline;
          const rightBody = headingInfo.id
            ? injectIdToOpeningTag(paired.right, headingInfo.id)
            : paired.right;

          const modTag = oldB.tag === 'mermaid' || newB.tag === 'mermaid' ? 'mermaid' : newB.tag;
          const modHeading = getCurrentHeadingText(currentSectionIndex);
          inlineEntries.push({
            html: `<div class="diff-block diff-block-mod reviewable-block editable-block" data-change-idx="${idx}"${srcRangeAttrs(newB.srcStart, newB.srcEnd)}${oldRangeAttrs(oldB.srcStart, oldB.srcEnd)}${blockMetaAttrs('modified', modTag, modHeading)}>${inlineBody}</div>`,
            sectionIndex: currentSectionIndex,
          });
          sideBySideRows.push({
            leftHtml: paired.left,
            rightHtml: rightBody,
            kind: 'modified',
            changeIndex: idx,
            headingId: headingInfo.id,
            isHeading: Boolean(headingInfo.id),
            sectionIndex: currentSectionIndex,
            headingText: modHeading,
            blockTag: modTag,
            oldSrcStart: oldB.srcStart,
            oldSrcEnd: oldB.srcEnd,
            newSrcStart: newB.srcStart,
            newSrcEnd: newB.srcEnd,
          });
        } else {
          const idx = nextChangeIdx();
          stats.removedBlocks++;
          markSectionChanged(currentSectionIndex);
          const rendered = renderBlockHtml(oldB, 'removed');
          const delHeading = getCurrentHeadingText(currentSectionIndex);
          inlineEntries.push({
            html: `<div class="diff-block diff-block-del reviewable-block" data-change-idx="${idx}"${oldRangeAttrs(oldB.srcStart, oldB.srcEnd)}${blockMetaAttrs('removed', oldB.tag, delHeading)}>${rendered}</div>`,
            sectionIndex: currentSectionIndex,
          });
          sideBySideRows.push({
            leftHtml: rendered,
            rightHtml: '',
            kind: 'removed',
            changeIndex: idx,
            sectionIndex: currentSectionIndex,
            headingText: delHeading,
            blockTag: oldB.tag,
            oldSrcStart: oldB.srcStart,
            oldSrcEnd: oldB.srcEnd,
          });
        }
      }

      for (let a = 0; a < addedSlice.length; a++) {
        if (usedAdded.has(a)) {
          continue;
        }
        const newB = addedSlice[a];
        const idx = nextChangeIdx();
        stats.addedBlocks++;
        const headingInfo = registerHeading(newB, true);
        if (headingInfo.sectionIndex !== undefined) {
          currentSectionIndex = headingInfo.sectionIndex;
        } else {
          markSectionChanged(currentSectionIndex);
        }
        let rendered = renderBlockHtml(newB, 'added');
        if (headingInfo.id) {
          rendered = injectIdToOpeningTag(rendered, headingInfo.id);
        }
        const addHeading = getCurrentHeadingText(currentSectionIndex);
        inlineEntries.push({
          html: `<div class="diff-block diff-block-ins reviewable-block editable-block" data-change-idx="${idx}"${srcRangeAttrs(newB.srcStart, newB.srcEnd)}${blockMetaAttrs('added', newB.tag, addHeading)}>${rendered}</div>`,
          sectionIndex: currentSectionIndex,
        });
        sideBySideRows.push({
          leftHtml: '',
          rightHtml: rendered,
          kind: 'added',
          changeIndex: idx,
          headingId: headingInfo.id,
          isHeading: Boolean(headingInfo.id),
          sectionIndex: currentSectionIndex,
          headingText: addHeading,
          blockTag: newB.tag,
          newSrcStart: newB.srcStart,
          newSrcEnd: newB.srcEnd,
        });
      }

      i++;
    } else if (part.removed) {
      const removedSlice = oldBlocks.slice(oldCursor, oldCursor + part.value.length);
      oldCursor += part.value.length;
      for (const oldB of removedSlice) {
        const idx = nextChangeIdx();
        stats.removedBlocks++;
        markSectionChanged(currentSectionIndex);
        const rendered = renderBlockHtml(oldB, 'removed');
        const delHeading = getCurrentHeadingText(currentSectionIndex);
        inlineEntries.push({
          html: `<div class="diff-block diff-block-del reviewable-block" data-change-idx="${idx}"${oldRangeAttrs(oldB.srcStart, oldB.srcEnd)}${blockMetaAttrs('removed', oldB.tag, delHeading)}>${rendered}</div>`,
          sectionIndex: currentSectionIndex,
        });
        sideBySideRows.push({
          leftHtml: rendered,
          rightHtml: '',
          kind: 'removed',
          changeIndex: idx,
          sectionIndex: currentSectionIndex,
          headingText: delHeading,
          blockTag: oldB.tag,
          oldSrcStart: oldB.srcStart,
          oldSrcEnd: oldB.srcEnd,
        });
      }
    } else if (part.added) {
      const addedSlice = newBlocks.slice(newCursor, newCursor + part.value.length);
      newCursor += part.value.length;
      for (const newB of addedSlice) {
        const idx = nextChangeIdx();
        stats.addedBlocks++;
        const headingInfo = registerHeading(newB, true);
        if (headingInfo.sectionIndex !== undefined) {
          currentSectionIndex = headingInfo.sectionIndex;
        } else {
          markSectionChanged(currentSectionIndex);
        }
        let rendered = renderBlockHtml(newB, 'added');
        if (headingInfo.id) {
          rendered = injectIdToOpeningTag(rendered, headingInfo.id);
        }
        const addHeading = getCurrentHeadingText(currentSectionIndex);
        inlineEntries.push({
          html: `<div class="diff-block diff-block-ins reviewable-block editable-block" data-change-idx="${idx}"${srcRangeAttrs(newB.srcStart, newB.srcEnd)}${blockMetaAttrs('added', newB.tag, addHeading)}>${rendered}</div>`,
          sectionIndex: currentSectionIndex,
        });
        sideBySideRows.push({
          leftHtml: '',
          rightHtml: rendered,
          kind: 'added',
          changeIndex: idx,
          headingId: headingInfo.id,
          isHeading: Boolean(headingInfo.id),
          sectionIndex: currentSectionIndex,
          headingText: addHeading,
          blockTag: newB.tag,
          newSrcStart: newB.srcStart,
          newSrcEnd: newB.srcEnd,
        });
      }
    } else {
      const equalOldSlice = oldBlocks.slice(oldCursor, oldCursor + part.value.length);
      const equalSlice = newBlocks.slice(newCursor, newCursor + part.value.length);
      oldCursor += part.value.length;
      newCursor += part.value.length;
      for (let eqIdx = 0; eqIdx < equalSlice.length; eqIdx++) {
        const eqB = equalSlice[eqIdx];
        const eqOldB = equalOldSlice[eqIdx];
        const headingInfo = registerHeading(eqB, false);
        if (headingInfo.sectionIndex !== undefined) {
          currentSectionIndex = headingInfo.sectionIndex;
        }
        let rendered = renderBlockHtml(eqB, 'equal');
        const eqHeading = getCurrentHeadingText(headingInfo.sectionIndex ?? currentSectionIndex);
        if (headingInfo.id) {
          rendered = injectIdToOpeningTag(rendered, headingInfo.id);
          inlineEntries.push({
            html: rendered,
            sectionIndex: headingInfo.sectionIndex,
            isEqualHeading: true,
            srcStart: eqB.srcStart,
            srcEnd: eqB.srcEnd,
            oldSrcStart: eqOldB?.srcStart,
            oldSrcEnd: eqOldB?.srcEnd,
            blockTag: eqB.tag,
            headingText: eqHeading,
          });
        } else {
          inlineEntries.push({
            html: `<div class="diff-equal reviewable-block editable-block"${srcRangeAttrs(eqB.srcStart, eqB.srcEnd)}${oldRangeAttrs(eqOldB?.srcStart, eqOldB?.srcEnd)}${blockMetaAttrs('equal', eqB.tag, eqHeading)}>${rendered}</div>`,
            sectionIndex: currentSectionIndex,
          });
        }
        sideBySideRows.push({
          leftHtml: rendered,
          rightHtml: rendered,
          kind: 'equal',
          headingId: headingInfo.id,
          isHeading: Boolean(headingInfo.id),
          sectionIndex: headingInfo.sectionIndex ?? currentSectionIndex,
          headingText: eqHeading,
          blockTag: eqB.tag,
          oldSrcStart: eqOldB?.srcStart,
          oldSrcEnd: eqOldB?.srcEnd,
          newSrcStart: eqB.srcStart,
          newSrcEnd: eqB.srcEnd,
        });
      }
    }
  }

  const inlineHtml = inlineEntries
    .map((entry) => {
      if (entry.isEqualHeading && entry.sectionIndex !== undefined) {
        const hasSectionChanges = toc[entry.sectionIndex]?.hasChanges ?? false;
        const cls = hasSectionChanges
          ? 'diff-heading-ctx reviewable-block editable-block'
          : 'diff-equal reviewable-block editable-block';
        return `<div class="${cls}"${srcRangeAttrs(entry.srcStart, entry.srcEnd)}${oldRangeAttrs(entry.oldSrcStart, entry.oldSrcEnd)}${blockMetaAttrs('equal', entry.blockTag, entry.headingText)}>${entry.html}</div>`;
      }
      return entry.html;
    })
    .join('\n');

  return {
    inlineHtml,
    sideBySideRows,
    toc,
    stats,
    hasChanges: stats.changes > 0,
    hasMermaid,
    hasMath,
  };
}
