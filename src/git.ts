import { execFile } from 'child_process';
import * as path from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export type BaseRef =
  | { kind: 'head' }
  | { kind: 'staged' }
  | { kind: 'ref'; ref: string; label: string };

export interface GitBaseResult {
  content: string;
  isNewFile: boolean;
  isGitRepo: boolean;
  repoRoot?: string;
  relativePath: string;
  refLabel: string;
  error?: string;
}

export interface GitRefOption {
  label: string;
  description: string;
  baseRef: BaseRef;
}

export function formatBaseRefLabel(baseRef: BaseRef): string {
  if (baseRef.kind === 'head') {
    return 'HEAD';
  }
  if (baseRef.kind === 'staged') {
    return 'Staged';
  }
  return baseRef.label;
}

export async function getRepoRoot(filePath: string): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync('git', ['rev-parse', '--show-toplevel'], {
      cwd: path.dirname(filePath),
      maxBuffer: 1024 * 1024,
    });
    return stdout.trim();
  } catch {
    return null;
  }
}

export async function getBaseContent(
  filePath: string,
  baseRef: BaseRef = { kind: 'head' }
): Promise<GitBaseResult> {
  const fileName = path.basename(filePath);
  const refLabel = formatBaseRefLabel(baseRef);
  const repoRoot = await getRepoRoot(filePath);

  if (!repoRoot) {
    return {
      content: '',
      isNewFile: true,
      isGitRepo: false,
      relativePath: fileName,
      refLabel,
      error: 'File is not inside a Git repository.',
    };
  }

  const relativePath = path.relative(repoRoot, filePath).split(path.sep).join('/');
  const gitSpec =
    baseRef.kind === 'head'
      ? `HEAD:${relativePath}`
      : baseRef.kind === 'staged'
        ? `:${relativePath}`
        : `${baseRef.ref}:${relativePath}`;

  try {
    const { stdout } = await execFileAsync('git', ['show', gitSpec], {
      cwd: repoRoot,
      maxBuffer: 20 * 1024 * 1024,
    });
    return {
      content: stdout,
      isNewFile: false,
      isGitRepo: true,
      repoRoot,
      relativePath,
      refLabel,
    };
  } catch {
    return {
      content: '',
      isNewFile: true,
      isGitRepo: true,
      repoRoot,
      relativePath,
      refLabel,
    };
  }
}

export async function getBaseBinaryFile(
  repoRoot: string,
  repoRelPath: string,
  baseRef: BaseRef = { kind: 'head' }
): Promise<Buffer | null> {
  const gitSpec =
    baseRef.kind === 'head'
      ? `HEAD:${repoRelPath}`
      : baseRef.kind === 'staged'
        ? `:${repoRelPath}`
        : `${baseRef.ref}:${repoRelPath}`;

  try {
    const { stdout } = await execFileAsync('git', ['show', gitSpec], {
      cwd: repoRoot,
      encoding: 'buffer',
      maxBuffer: 25 * 1024 * 1024,
    });
    return Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout);
  } catch {
    return null;
  }
}

export async function listGitRefOptions(filePath: string): Promise<GitRefOption[]> {
  const options: GitRefOption[] = [
    {
      label: 'HEAD',
      description: 'Compare Working Tree against last commit (HEAD)',
      baseRef: { kind: 'head' },
    },
    {
      label: 'Staged (Index)',
      description: 'Compare Working Tree against staged changes',
      baseRef: { kind: 'staged' },
    },
  ];

  const repoRoot = await getRepoRoot(filePath);
  if (!repoRoot) {
    return options;
  }

  try {
    const { stdout: branchOut } = await execFileAsync(
      'git',
      ['branch', '--format=%(refname:short)'],
      { cwd: repoRoot, maxBuffer: 1024 * 1024 }
    );
    const branches = branchOut
      .split('\n')
      .map((b) => b.trim())
      .filter(Boolean);
    for (const branch of branches) {
      options.push({
        label: `$(git-branch) ${branch}`,
        description: 'Branch',
        baseRef: { kind: 'ref', ref: branch, label: branch },
      });
    }
  } catch {
    // Ignore branch listing errors
  }

  try {
    const { stdout: logOut } = await execFileAsync(
      'git',
      ['log', '-n', '20', '--pretty=format:%h%x09%s%x09%cr'],
      { cwd: repoRoot, maxBuffer: 1024 * 1024 }
    );
    const lines = logOut.split('\n').filter(Boolean);
    for (const line of lines) {
      const [hash, subject, relTime] = line.split('\t');
      if (hash) {
        options.push({
          label: `$(git-commit) ${hash}`,
          description: `${subject ?? ''} (${relTime ?? ''})`.trim(),
          baseRef: { kind: 'ref', ref: hash, label: hash },
        });
      }
    }
  } catch {
    // Ignore log errors on repos with no commits
  }

  return options;
}
