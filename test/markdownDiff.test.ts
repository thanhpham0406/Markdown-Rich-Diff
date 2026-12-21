import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdownDiff, splitFrontmatter, splitTopLevelBlocks } from '../src/markdownDiff';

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
