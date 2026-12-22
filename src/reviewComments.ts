export interface ReviewComment {
  id: string;
  blockKey: string;
  changeIndex?: number;
  kind: 'equal' | 'added' | 'removed' | 'modified';
  blockTag?: string;
  heading?: string;
  oldStart?: number;
  oldEnd?: number;
  newStart?: number;
  newEnd?: number;
  oldSnippet?: string;
  newSnippet?: string;
  body: string;
  resolved?: boolean;
  createdAt: number;
}

export interface FileReviewState {
  comments: ReviewComment[];
  generalNote: string;
}

export interface BuildReviewPromptOptions {
  relativePath: string;
  baseRefLabel: string;
  comments: ReviewComment[];
  generalNote?: string;
  includeResolved?: boolean;
}

function chooseFence(content: string): string {
  let maxRun = 2;
  const matches = content.match(/`+/g);
  if (matches) {
    for (const m of matches) {
      if (m.length > maxRun) {
        maxRun = m.length;
      }
    }
  }
  return '`'.repeat(maxRun + 1);
}

function formatLineRange(start?: number, end?: number): string | undefined {
  if (start === undefined || end === undefined) {
    return undefined;
  }
  const oneBasedStart = start + 1;
  const oneBasedEnd = Math.max(oneBasedStart, end);
  if (oneBasedStart === oneBasedEnd) {
    return `Line ${oneBasedStart}`;
  }
  return `Lines ${oneBasedStart}–${oneBasedEnd}`;
}

function formatKindLabel(kind: ReviewComment['kind']): string {
  switch (kind) {
    case 'added':
      return 'Added';
    case 'removed':
      return 'Removed';
    case 'modified':
      return 'Modified';
    default:
      return 'Unchanged';
  }
}

function indentBlock(text: string, prefix: string): string {
  return text
    .split('\n')
    .map((line) => `${prefix}${line}`)
    .join('\n');
}

export function buildReviewPrompt(options: BuildReviewPromptOptions): string {
  const {
    relativePath,
    baseRefLabel,
    comments,
    generalNote = '',
    includeResolved = false,
  } = options;

  const activeComments = comments
    .filter((c) => c.body.trim().length > 0 && (includeResolved || !c.resolved))
    .slice()
    .sort((a, b) => {
      const aLine = a.newStart ?? a.oldStart ?? Number.MAX_SAFE_INTEGER;
      const bLine = b.newStart ?? b.oldStart ?? Number.MAX_SAFE_INTEGER;
      if (aLine !== bLine) {
        return aLine - bLine;
      }
      return a.createdAt - b.createdAt;
    });

  const trimmedNote = generalNote.trim();
  if (activeComments.length === 0 && !trimmedNote) {
    return '';
  }

  const parts: string[] = [
    `Please update \`${relativePath}\` to address the following PR review comments (comparing Working Tree against \`${baseRefLabel}\`).`,
  ];

  if (trimmedNote) {
    parts.push('', '### General Review Note', trimmedNote);
  }

  if (activeComments.length > 0) {
    parts.push('', `### Review Comments (${activeComments.length})`);

    activeComments.forEach((comment, idx) => {
      const meta: string[] = [formatKindLabel(comment.kind)];
      const newRange = formatLineRange(comment.newStart, comment.newEnd);
      const oldRange = formatLineRange(comment.oldStart, comment.oldEnd);
      if (newRange) {
        meta.push(newRange);
      } else if (oldRange) {
        meta.push(`${oldRange} in ${baseRefLabel}`);
      }
      if (comment.blockTag && comment.blockTag !== 'p') {
        meta.push(comment.blockTag);
      }
      if (comment.heading) {
        meta.push(`Section: ${comment.heading}`);
      }

      const itemLines: string[] = [`${idx + 1}. **[${meta.join(' · ')}]**`];
      itemLines.push(`   - **Comment:** ${comment.body.trim().replace(/\n/g, '\n     ')}`);

      const oldText = (comment.oldSnippet ?? '').trim();
      const newText = (comment.newSnippet ?? '').trim();

      if (comment.kind === 'modified' && oldText && newText) {
        const oldFence = chooseFence(oldText);
        const newFence = chooseFence(newText);
        itemLines.push(`   - **Before (\`${baseRefLabel}\`):**`);
        itemLines.push(`     ${oldFence}markdown`);
        itemLines.push(indentBlock(oldText, '     '));
        itemLines.push(`     ${oldFence}`);
        itemLines.push('   - **After (Working Tree):**');
        itemLines.push(`     ${newFence}markdown`);
        itemLines.push(indentBlock(newText, '     '));
        itemLines.push(`     ${newFence}`);
      } else if (newText) {
        const newFence = chooseFence(newText);
        itemLines.push('   - **Current block:**');
        itemLines.push(`     ${newFence}markdown`);
        itemLines.push(indentBlock(newText, '     '));
        itemLines.push(`     ${newFence}`);
      } else if (oldText) {
        const oldFence = chooseFence(oldText);
        itemLines.push(`   - **Removed block (from \`${baseRefLabel}\`):**`);
        itemLines.push(`     ${oldFence}markdown`);
        itemLines.push(indentBlock(oldText, '     '));
        itemLines.push(`     ${oldFence}`);
      }

      parts.push('', itemLines.join('\n'));
    });
  }

  parts.push(
    '',
    'Please apply all requested changes accurately while preserving existing Markdown formatting and untouched sections.'
  );

  return parts.join('\n');
}
