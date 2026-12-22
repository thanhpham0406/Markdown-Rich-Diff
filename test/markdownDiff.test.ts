import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdownDiff, renderMarkdownFragment, splitFrontmatter, splitTopLevelBlocks } from '../src/markdownDiff';
import { buildWebviewHtml } from '../src/webview';
import { buildReviewPrompt } from '../src/reviewComments';

test('splitFrontmatter extracts YAML frontmatter cleanly', () => {
  const md = '---\nid: PRO-001\nstatus: draft\n---\n\n# Title\n';
  const res = splitFrontmatter(md);
  assert.equal(res.frontmatter, 'id: PRO-001\nstatus: draft');
  assert.equal(res.body.trim(), '# Title');
});

test('no changes produces clean diff with zero changes', () => {
  const md = '# Heading\n\nHello **world**.\n';
  const res = renderMarkdownDiff(md, md);
  assert.equal(res.hasChanges, false);
  assert.equal(res.stats.changes, 0);
  assert.equal(res.hasMermaid, false);
  assert.equal(res.sideBySideRows.every((r) => r.kind === 'equal'), true);
});

test('new file marks all blocks as added', () => {
  const md = '# Title\n\nFirst paragraph.\n';
  const res = renderMarkdownDiff('', md);
  assert.equal(res.hasChanges, true);
  assert.equal(res.stats.addedBlocks, 2);
  assert.equal(res.stats.removedBlocks, 0);
  assert.match(res.inlineHtml, /diff-block-ins/);
});

test('paragraph edit produces word-level inline ins/del and side-by-side pair', () => {
  const oldMd = 'This is the old sentence here.';
  const newMd = 'This is the new sentence here.';
  const res = renderMarkdownDiff(oldMd, newMd);

  assert.equal(res.stats.modifiedBlocks, 1);
  assert.match(res.inlineHtml, /<del class="diff-del">old<\/del>/);
  assert.match(res.inlineHtml, /<ins class="diff-ins">new<\/ins>/);

  const row = res.sideBySideRows[0];
  assert.equal(row.kind, 'modified');
  assert.match(row.leftHtml, /<del class="diff-del">old<\/del>/);
  assert.match(row.rightHtml, /<ins class="diff-ins">new<\/ins>/);
});

test('table diff preserves thead and tbody and highlights modified cells and added rows', () => {
  const oldMd = [
    '| Name | Status |',
    '| --- | --- |',
    '| Alpha | draft |',
    '| Beta | done |',
  ].join('\n');

  const newMd = [
    '| Name | Status |',
    '| --- | --- |',
    '| Alpha | approved |',
    '| Beta | done |',
    '| Gamma | new |',
  ].join('\n');

  const res = renderMarkdownDiff(oldMd, newMd);
  assert.equal(res.stats.modifiedBlocks, 1);
  assert.match(res.inlineHtml, /<table><thead>/);
  assert.match(res.inlineHtml, /<tbody>/);
  assert.match(res.inlineHtml, /<del class="diff-del">draft<\/del>/);
  assert.match(res.inlineHtml, /<ins class="diff-ins">approved<\/ins>/);
  assert.match(res.inlineHtml, /class="diff-row-ins"/);
});

test('list diff highlights added and modified list items', () => {
  const oldMd = '- Item A\n- Item B\n';
  const newMd = '- Item A\n- Item C\n- Item D\n';
  const res = renderMarkdownDiff(oldMd, newMd);

  assert.equal(res.stats.modifiedBlocks, 1);
  assert.match(res.inlineHtml, /<ul>/);
  assert.match(res.inlineHtml, /diff-li-mod/);
  assert.match(res.inlineHtml, /diff-li-ins/);
});

test('task lists render disabled checkboxes', () => {
  const md = '- [x] Done task\n- [ ] Open task\n';
  const res = renderMarkdownDiff(md, md);
  assert.match(res.inlineHtml, /<input type="checkbox" class="task-checkbox" disabled checked>/);
  assert.match(res.inlineHtml, /<input type="checkbox" class="task-checkbox" disabled>/);
});

test('syntax highlighting adds hljs spans to fenced code blocks', () => {
  const md = '```ts\nconst answer = 42;\n```\n';
  const res = renderMarkdownDiff(md, md);
  assert.match(res.inlineHtml, /class="hljs"/);
  assert.match(res.inlineHtml, /hljs-keyword/);
});

test('mermaid modified block renders Old vs New visual compare and source diff', () => {
  const oldMd = '```mermaid\nflowchart LR\n  A --> B\n```\n';
  const newMd = '```mermaid\nflowchart LR\n  A --> B\n  B --> C\n```\n';
  const res = renderMarkdownDiff(oldMd, newMd, { baseRefLabel: 'main' });

  assert.equal(res.hasMermaid, true);
  assert.equal(res.stats.modifiedBlocks, 1);
  assert.match(res.inlineHtml, /mermaid-compare/);
  assert.match(res.inlineHtml, /dot-del"><\/span>main/);
  assert.match(res.inlineHtml, /data-mermaid-b64=/);
  assert.match(res.inlineHtml, /diff-code-ins/);
});

test('mermaid added block renders added mermaid card', () => {
  const newMd = '```mermaid\nsequenceDiagram\n  Alice->>Bob: Hi\n```\n';
  const res = renderMarkdownDiff('', newMd);

  assert.equal(res.hasMermaid, true);
  assert.equal(res.stats.addedBlocks, 1);
  assert.match(res.inlineHtml, /mermaid-added/);
});

test('defaultMermaidView option controls initial visibility of modified mermaid card', () => {
  const oldMd = '```mermaid\nflowchart LR\n  A --> B\n```\n';
  const newMd = '```mermaid\nflowchart LR\n  A --> C\n```\n';
  const res = renderMarkdownDiff(oldMd, newMd, { defaultMermaidView: 'diagram' });

  assert.match(res.inlineHtml, /data-mermaid-view="diagram"/);
  assert.match(res.inlineHtml, /mermaid-source hidden/);
});

test('TOC tracks headings and marks parent sections when a subsection changes', () => {
  const oldMd = [
    '# Root',
    '',
    '## Section A',
    '',
    'Unchanged text.',
    '',
    '## Section B',
    '',
    'Old line.',
  ].join('\n');

  const newMd = [
    '# Root',
    '',
    '## Section A',
    '',
    'Unchanged text.',
    '',
    '## Section B',
    '',
    'New line.',
  ].join('\n');

  const res = renderMarkdownDiff(oldMd, newMd);
  assert.equal(res.toc.length, 3);
  assert.equal(res.toc[0].text, 'Root');
  assert.equal(res.toc[0].hasChanges, true);
  assert.equal(res.toc[1].text, 'Section A');
  assert.equal(res.toc[1].hasChanges, false);
  assert.equal(res.toc[2].text, 'Section B');
  assert.equal(res.toc[2].hasChanges, true);
});

test('resolveImageSrc rewrites relative image paths', () => {
  const md = '![Diagram](./assets/flow.png)';
  const res = renderMarkdownDiff(md, md, {
    resolveImageSrc: (src) => `vscode-webview://mock/${src.replace('./', '')}`,
  });
  assert.match(res.inlineHtml, /src="vscode-webview:\/\/mock\/assets\/flow\.png"/);
});

test('frontmatter changes are tracked and highlighted', () => {
  const oldMd = '---\nstatus: draft\n---\n\nBody text.';
  const newMd = '---\nstatus: approved\n---\n\nBody text.';
  const res = renderMarkdownDiff(oldMd, newMd);

  assert.equal(res.hasChanges, true);
  assert.equal(res.stats.modifiedBlocks, 1);
  assert.match(res.inlineHtml, /md-frontmatter/);
  assert.match(res.inlineHtml, /fm-table/);
  assert.match(res.inlineHtml, /<del class="diff-del">draft<\/del>/);
  assert.match(res.inlineHtml, /<ins class="diff-ins">approved<\/ins>/);
});

test('splitTopLevelBlocks preserves nested lists as a single block', () => {
  const html = '<ul><li>A<ul><li>A1</li></ul></li></ul><p>After</p>';
  const blocks = splitTopLevelBlocks(html);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].tag, 'ul');
  assert.equal(blocks[1].tag, 'p');
});

test('raw HTML blocks and HTML img src attributes are rendered and rewritten', () => {
  const md = [
    '<h1 align="center">Hero Title</h1>',
    '',
    '<p align="center">',
    '  <img src="media/demo-side-by-side.png" alt="Demo" width="90%" />',
    '</p>',
  ].join('\n');

  const res = renderMarkdownDiff(md, md, {
    resolveImageSrc: (src) => `vscode-webview://mock/${src}`,
  });

  assert.match(res.inlineHtml, /<h1[^>]*align="center"[^>]*>Hero Title<\/h1>/);
  assert.match(res.inlineHtml, /<p align="center">/);
  assert.match(res.inlineHtml, /src="vscode-webview:\/\/mock\/media\/demo-side-by-side\.png"/);
});

test('raw HTML sanitization strips scripts, event handlers, and javascript URLs', () => {
  const md = '<p onclick="alert(1)">Hello</p><script>evil()</script><a href="javascript:alert(1)">Link</a>';
  const res = renderMarkdownDiff(md, md);

  assert.doesNotMatch(res.inlineHtml, /<script/i);
  assert.doesNotMatch(res.inlineHtml, /onclick=/i);
  assert.doesNotMatch(res.inlineHtml, /javascript:/i);
  assert.match(res.inlineHtml, /<p>Hello<\/p>/);
});

test('HTML comments do not break splitTopLevelBlocks', () => {
  const html = '<!-- comment --><p>First</p><!-- another --><p>Second</p>';
  const blocks = splitTopLevelBlocks(html);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].text, 'First');
  assert.equal(blocks[1].text, 'Second');
});

test('GitHub alerts render structured callout cards', () => {
  const md = '> [!NOTE]\n> Helpful context here.\n\n> [!WARNING]\n> Watch out!\n';
  const res = renderMarkdownDiff(md, md);

  assert.match(res.inlineHtml, /md-alert md-alert-note/);
  assert.match(res.inlineHtml, /md-alert md-alert-warning/);
  assert.match(res.inlineHtml, /Helpful context here\./);
});

test('KaTeX renders inline and display LaTeX math offline without breaking prices', () => {
  const md = 'Inline math $x + 12$ and price $100 USD.\n\n$$\n\\int_{-\\infty}^{\\infty} e^{-x^2} = \\sqrt{\\pi}\n$$\n';
  const res = renderMarkdownDiff(md, md);

  assert.equal(res.hasMath, true);
  assert.match(res.inlineHtml, /md-math-inline/);
  assert.match(res.inlineHtml, /md-math-block/);
  assert.match(res.inlineHtml, /class="katex"/);
  assert.match(res.inlineHtml, /price \$100 USD/);
});

test('resolveOldImageSrc resolves base-ref images independently from working-tree images', () => {
  const oldMd = '![Old](media/demo.jpg)';
  const newMd = '![New](media/demo.png)';
  const res = renderMarkdownDiff(oldMd, newMd, {
    resolveOldImageSrc: (src) => `data:image/jpeg;base64,OLD_${src}`,
    resolveImageSrc: (src) => `vscode-webview://new/${src}`,
  });

  assert.match(res.sideBySideRows[0].leftHtml, /data:image\/jpeg;base64,OLD_media\/demo\.jpg/);
  assert.match(res.sideBySideRows[0].rightHtml, /vscode-webview:\/\/new\/media\/demo\.png/);
});

test('working-tree blocks include exact source line ranges accounting for frontmatter', () => {
  const md = [
    '---',
    'title: Demo',
    '---',
    '',
    '# Heading',
    '',
    'Hello paragraph.',
  ].join('\n');

  const res = renderMarkdownDiff(md, md);
  // Frontmatter is lines 0..3, Heading is line 4..5, Paragraph is line 6..7
  assert.equal(res.sideBySideRows[0].newSrcStart, 0);
  assert.equal(res.sideBySideRows[0].newSrcEnd, 3);
  assert.equal(res.sideBySideRows[1].newSrcStart, 4);
  assert.equal(res.sideBySideRows[1].newSrcEnd, 5);
  assert.equal(res.sideBySideRows[2].newSrcStart, 6);
  assert.equal(res.sideBySideRows[2].newSrcEnd, 7);
  assert.match(res.inlineHtml, /data-src-start="4" data-src-end="5"/);
  assert.match(res.inlineHtml, /data-src-start="6" data-src-end="7"/);
});

test('buildWebviewHtml emits syntactically valid inline JavaScript', () => {
  const md = '# Title\n\nHello **world**.\n';
  const diff = renderMarkdownDiff('# Title\n\nOld.\n', md);
  const html = buildWebviewHtml({
    fileName: 'test.md',
    relativePath: 'test.md',
    baseRefLabel: 'HEAD',
    isNewFile: false,
    isGitRepo: true,
    mode: 'side-by-side',
    previewTheme: 'paper',
    onlyChanges: false,
    tocOpen: false,
    cspSource: 'vscode-webview://test',
    currentMarkdown: md,
    diff,
  });

  const scriptMatch = html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'Expected inline script block');
  // Throws SyntaxError if any escaping bug exists inside the inline webview script
  assert.doesNotThrow(() => new Function(scriptMatch[1]));
});

test('renderMarkdownFragment renders live preview for Markdown, Alerts, KaTeX, and images', () => {
  const md = '## Live Title\n\n> [!TIP]\n> Formula $x + 1$ and ![img](media/a.png)\n';
  const res = renderMarkdownFragment(md, {
    resolveImageSrc: (src) => `vscode-webview://live/${src}`,
  });
  assert.equal(res.hasMath, true);
  assert.equal(res.hasMermaid, false);
  assert.match(res.html, /<h2>Live Title<\/h2>/);
  assert.match(res.html, /md-alert md-alert-tip/);
  assert.match(res.html, /class="katex"/);
  assert.match(res.html, /src="vscode-webview:\/\/live\/media\/a\.png"/);
});

test('renderMarkdownDiff attaches old/new line ranges and block metadata for PR review & Explain', () => {
  const oldMd = '# Architecture\n\nOld paragraph.\n\n```mermaid\nflowchart LR\n  A --> B\n```\n';
  const newMd = '# Architecture\n\nNew paragraph.\n\n```mermaid\nflowchart LR\n  A --> C\n```\n';
  const res = renderMarkdownDiff(oldMd, newMd);

  assert.match(res.inlineHtml, /data-diff-kind="modified"/);
  assert.match(res.inlineHtml, /data-block-tag="mermaid"/);
  assert.match(res.inlineHtml, /data-heading="Architecture"/);
  assert.match(res.inlineHtml, /data-old-start="\d+" data-old-end="\d+"/);

  const mermaidRow = res.sideBySideRows.find((r) => r.blockTag === 'mermaid');
  assert.ok(mermaidRow, 'Expected mermaid side-by-side row');
  assert.equal(mermaidRow.kind, 'modified');
  assert.equal(mermaidRow.headingText, 'Architecture');
  assert.ok(mermaidRow.oldSrcStart !== undefined && mermaidRow.newSrcStart !== undefined);
});

test('buildReviewPrompt formats PR comments cleanly, skips resolved, and escapes nested fences', () => {
  const prompt = buildReviewPrompt({
    relativePath: 'docs/architecture.md',
    baseRefLabel: 'HEAD',
    generalNote: 'Keep tone concise and update all diagrams.',
    comments: [
      {
        id: 'c2',
        blockKey: 'chg:1',
        kind: 'modified',
        blockTag: 'mermaid',
        heading: 'Auth Flow',
        oldStart: 10,
        oldEnd: 14,
        newStart: 10,
        newEnd: 15,
        oldSnippet: '```mermaid\nflowchart LR\n  A --> B\n```',
        newSnippet: '```mermaid\nflowchart LR\n  A --> C\n```',
        body: 'Add a retry edge from C back to A.',
        resolved: false,
        createdAt: 200,
      },
      {
        id: 'c1',
        blockKey: 'chg:0',
        kind: 'added',
        heading: 'Overview',
        newStart: 2,
        newEnd: 4,
        newSnippet: 'New intro paragraph.',
        body: 'Shorten this to one sentence.',
        resolved: false,
        createdAt: 100,
      },
      {
        id: 'c3',
        blockKey: 'chg:2',
        kind: 'removed',
        oldStart: 20,
        oldEnd: 22,
        oldSnippet: 'Deleted note.',
        body: 'Already handled.',
        resolved: true,
        createdAt: 300,
      },
    ],
  });

  assert.match(prompt, /Please update `docs\/architecture\.md`/);
  assert.match(prompt, /### General Review Note\nKeep tone concise/);
  assert.match(prompt, /### Review Comments \(2\)/);
  // Ordered by line number: Overview (Line 3-4) comes before Auth Flow (Line 11-15)
  assert.ok(prompt.indexOf('Shorten this to one sentence.') < prompt.indexOf('Add a retry edge'));
  // Resolved comment is excluded
  assert.doesNotMatch(prompt, /Already handled\./);
  // Nested triple-backtick Mermaid block uses 4-backtick outer fence
  assert.match(prompt, /````markdown/);
});
