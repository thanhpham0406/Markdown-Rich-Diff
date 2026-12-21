import * as fs from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { BaseRef, getBaseBinaryFile, getBaseContent, getRepoRoot, listGitRefOptions } from './git';
import { MermaidViewMode, renderMarkdownDiff } from './markdownDiff';
import { buildWebviewHtml, PreviewTheme, ViewMode } from './webview';

function getConfig() {
  const cfg = vscode.workspace.getConfiguration('mdRenderedDiff');
  const viewMode = cfg.get<string>('defaultViewMode', 'inline');
  const mermaidView = cfg.get<string>('defaultMermaidView', 'both');
  const previewTheme = cfg.get<string>('previewTheme', 'auto');
  return {
    defaultViewMode: (viewMode === 'side-by-side' ? 'side-by-side' : 'inline') as ViewMode,
    defaultShowToc: cfg.get<boolean>('defaultShowToc', false),
    defaultOnlyChanges: cfg.get<boolean>('defaultOnlyChanges', false),
    defaultMermaidView: (
      mermaidView === 'diagram' || mermaidView === 'code' ? mermaidView : 'both'
    ) as MermaidViewMode,
    previewTheme: (
      previewTheme === 'github' || previewTheme === 'paper' ? previewTheme : 'auto'
    ) as PreviewTheme,
    autoRefresh: cfg.get<boolean>('autoRefresh', true),
  };
}

interface PanelSession {
  uri: vscode.Uri;
  panel: vscode.WebviewPanel;
  mode: ViewMode;
  previewTheme: PreviewTheme;
  onlyChanges: boolean;
  tocOpen: boolean;
  baseRef: BaseRef;
  disposables: vscode.Disposable[];
  timer?: NodeJS.Timeout;
}

const sessions = new Map<string, PanelSession>();
let extensionUri: vscode.Uri;

function resolveTargetUri(arg?: unknown): vscode.Uri | undefined {
  if (arg instanceof vscode.Uri) {
    return arg;
  }
  if (arg && typeof arg === 'object' && 'resourceUri' in arg) {
    const candidate = (arg as { resourceUri?: unknown }).resourceUri;
    if (candidate instanceof vscode.Uri) {
      return candidate;
    }
  }
  return vscode.window.activeTextEditor?.document.uri;
}

async function readCurrentContent(uri: vscode.Uri): Promise<string> {
  const openDoc = vscode.workspace.textDocuments.find(
    (doc) => doc.uri.toString() === uri.toString()
  );
  if (openDoc) {
    return openDoc.getText();
  }
  return fs.readFile(uri.fsPath, 'utf8');
}

function isLocalImageSrc(src: string): boolean {
  return Boolean(
    src &&
      !src.startsWith('http://') &&
      !src.startsWith('https://') &&
      !src.startsWith('data:') &&
      !src.startsWith('#')
  );
}

function guessImageMime(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.gif':
      return 'image/gif';
    case '.webp':
      return 'image/webp';
    case '.svg':
      return 'image/svg+xml';
    case '.avif':
      return 'image/avif';
    case '.ico':
      return 'image/x-icon';
    case '.bmp':
      return 'image/bmp';
    default:
      return 'application/octet-stream';
  }
}

function extractLocalImageSources(markdown: string): string[] {
  const found = new Set<string>();
  // Markdown images: ![alt](src "optional title")
  const mdImgRegex = /!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+["'][^"']*["'])?\s*\)/g;
  let m: RegExpExecArray | null;
  while ((m = mdImgRegex.exec(markdown)) !== null) {
    if (isLocalImageSrc(m[1])) {
      found.add(m[1]);
    }
  }
  // HTML images: <img ... src="..."> or <source ... src="...">
  const htmlImgRegex = /<(?:img|source)\b[^>]*?\bsrc\s*=\s*(["'])([^"']+)\1/gi;
  while ((m = htmlImgRegex.exec(markdown)) !== null) {
    if (isLocalImageSrc(m[2])) {
      found.add(m[2]);
    }
  }
  return Array.from(found);
}

function createImageResolver(filePath: string, webview: vscode.Webview): (src: string) => string {
  const fileDir = path.dirname(filePath);
  return (src: string) => {
    if (!isLocalImageSrc(src)) {
      return src;
    }
    const cleanSrc = src.split('?')[0].split('#')[0];
    const resolved = path.isAbsolute(cleanSrc) ? cleanSrc : path.resolve(fileDir, cleanSrc);
    return webview.asWebviewUri(vscode.Uri.file(resolved)).toString();
  };
}

async function createOldImageResolver(
  filePath: string,
  repoRoot: string | undefined,
  baseRef: BaseRef,
  baseMarkdown: string,
  fallbackResolver: (src: string) => string
): Promise<(src: string) => string> {
  if (!repoRoot || !baseMarkdown) {
    return fallbackResolver;
  }

  const localSources = extractLocalImageSources(baseMarkdown);
  if (localSources.length === 0) {
    return fallbackResolver;
  }

  const fileDir = path.dirname(filePath);
  const resolvedMap = new Map<string, string>();

  await Promise.all(
    localSources.map(async (src) => {
      const cleanSrc = src.split('?')[0].split('#')[0];
      const absPath = path.isAbsolute(cleanSrc) ? cleanSrc : path.resolve(fileDir, cleanSrc);
      const rel = path.relative(repoRoot, absPath).split(path.sep).join('/');
      if (!rel || rel.startsWith('..')) {
        return;
      }
      const buf = await getBaseBinaryFile(repoRoot, rel, baseRef);
      if (buf && buf.length > 0) {
        const mime = guessImageMime(cleanSrc);
        resolvedMap.set(src, `data:${mime};base64,${buf.toString('base64')}`);
      }
    })
  );

  return (src: string) => resolvedMap.get(src) ?? fallbackResolver(src);
}

async function updatePanel(session: PanelSession): Promise<void> {
  const filePath = session.uri.fsPath;
  const fileName = path.basename(filePath);

  try {
    const [baseResult, currentContent] = await Promise.all([
      getBaseContent(filePath, session.baseRef),
      readCurrentContent(session.uri),
    ]);

    const cfg = getConfig();
    const newImageResolver = createImageResolver(filePath, session.panel.webview);
    const oldImageResolver = await createOldImageResolver(
      filePath,
      baseResult.repoRoot,
      session.baseRef,
      baseResult.content,
      newImageResolver
    );
    const diff = renderMarkdownDiff(baseResult.content, currentContent, {
      resolveImageSrc: newImageResolver,
      resolveOldImageSrc: oldImageResolver,
      baseRefLabel: baseResult.refLabel,
      defaultMermaidView: cfg.defaultMermaidView,
    });

    const mermaidDiskUri = vscode.Uri.joinPath(extensionUri, 'dist', 'media', 'mermaid.min.js');
    const mermaidScriptUri = session.panel.webview.asWebviewUri(mermaidDiskUri).toString();
    const katexDiskUri = vscode.Uri.joinPath(extensionUri, 'dist', 'media', 'katex', 'katex.min.css');
    const katexCssUri = session.panel.webview.asWebviewUri(katexDiskUri).toString();

    session.panel.webview.html = buildWebviewHtml({
      fileName,
      relativePath: baseResult.relativePath,
      baseRefLabel: baseResult.refLabel,
      isNewFile: baseResult.isNewFile,
      isGitRepo: baseResult.isGitRepo,
      warning: baseResult.error,
      mode: session.mode,
      previewTheme: session.previewTheme,
      onlyChanges: session.onlyChanges,
      tocOpen: session.tocOpen,
      cspSource: session.panel.webview.cspSource,
      mermaidScriptUri,
      katexCssUri,
      diff,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    session.panel.webview.html = `<!DOCTYPE html><html><body style="font-family: sans-serif; padding: 16px;">
      <h3>Failed to render Markdown diff</h3>
      <pre>${message.replace(/</g, '&lt;')}</pre>
    </body></html>`;
  }
}

function scheduleUpdate(session: PanelSession): void {
  if (!getConfig().autoRefresh) {
    return;
  }
  if (session.timer) {
    clearTimeout(session.timer);
  }
  session.timer = setTimeout(() => {
    void updatePanel(session);
  }, 200);
}

async function promptBaseRef(session: PanelSession): Promise<void> {
  const options = await listGitRefOptions(session.uri.fsPath);
  const picked = await vscode.window.showQuickPick(options, {
    placeHolder: 'Select Git ref to compare against',
    matchOnDescription: true,
  });
  if (!picked) {
    return;
  }
  session.baseRef = picked.baseRef;
  await updatePanel(session);
}

async function openRenderedDiff(arg?: unknown): Promise<void> {
  const uri = resolveTargetUri(arg);
  if (!uri || uri.scheme !== 'file') {
    vscode.window.showWarningMessage('Open a local Markdown (.md) file first.');
    return;
  }

  const key = uri.fsPath;
  const existing = sessions.get(key);
  if (existing) {
    existing.panel.reveal(vscode.ViewColumn.Beside);
    await updatePanel(existing);
    return;
  }

  const fileName = path.basename(key);
  const repoRoot = await getRepoRoot(key);
  const localResourceRoots: vscode.Uri[] = [
    vscode.Uri.joinPath(extensionUri, 'dist', 'media'),
    vscode.Uri.file(path.dirname(key)),
  ];
  if (repoRoot) {
    localResourceRoots.push(vscode.Uri.file(repoRoot));
  }
  for (const folder of vscode.workspace.workspaceFolders ?? []) {
    localResourceRoots.push(folder.uri);
  }

  const panel = vscode.window.createWebviewPanel(
    'mdRenderedDiff',
    `Diff: ${fileName}`,
    vscode.ViewColumn.Beside,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots,
    }
  );

  const cfg = getConfig();
  const session: PanelSession = {
    uri,
    panel,
    mode: cfg.defaultViewMode,
    previewTheme: cfg.previewTheme,
    onlyChanges: cfg.defaultOnlyChanges,
    tocOpen: cfg.defaultShowToc,
    baseRef: { kind: 'head' },
    disposables: [],
  };

  sessions.set(key, session);

  session.disposables.push(
    panel.webview.onDidReceiveMessage(
      (msg: {
        type?: string;
        mode?: ViewMode;
        previewTheme?: PreviewTheme;
        onlyChanges?: boolean;
        tocOpen?: boolean;
      }) => {
        if (msg.type === 'stateChanged') {
          if (msg.mode === 'inline' || msg.mode === 'side-by-side') {
            session.mode = msg.mode;
          }
          if (
            msg.previewTheme === 'auto' ||
            msg.previewTheme === 'github' ||
            msg.previewTheme === 'paper'
          ) {
            session.previewTheme = msg.previewTheme;
          }
          if (typeof msg.onlyChanges === 'boolean') {
            session.onlyChanges = msg.onlyChanges;
          }
          if (typeof msg.tocOpen === 'boolean') {
            session.tocOpen = msg.tocOpen;
          }
        } else if (msg.type === 'refresh') {
          void updatePanel(session);
        } else if (msg.type === 'selectBaseRef') {
          void promptBaseRef(session);
        }
      }
    )
  );

  session.disposables.push(
    vscode.workspace.onDidChangeTextDocument((event) => {
      if (event.document.uri.fsPath === key) {
        scheduleUpdate(session);
      }
    })
  );

  session.disposables.push(
    vscode.workspace.onDidSaveTextDocument((doc) => {
      if (doc.uri.fsPath === key) {
        scheduleUpdate(session);
      }
    })
  );

  const watcher = vscode.workspace.createFileSystemWatcher(
    new vscode.RelativePattern(path.dirname(key), path.basename(key))
  );
  watcher.onDidChange(() => scheduleUpdate(session));
  watcher.onDidCreate(() => scheduleUpdate(session));
  session.disposables.push(watcher);

  panel.onDidDispose(() => {
    if (session.timer) {
      clearTimeout(session.timer);
    }
    for (const d of session.disposables) {
      d.dispose();
    }
    sessions.delete(key);
  });

  await updatePanel(session);
}

async function selectBaseRefCommand(): Promise<void> {
  const activeSession = Array.from(sessions.values()).find((s) => s.panel.active);
  if (activeSession) {
    await promptBaseRef(activeSession);
    return;
  }
  const activeUri = vscode.window.activeTextEditor?.document.uri;
  if (activeUri) {
    const existing = sessions.get(activeUri.fsPath);
    if (existing) {
      await promptBaseRef(existing);
      return;
    }
  }
  vscode.window.showInformationMessage('Open a Markdown Rendered Diff tab first.');
}

export function activate(context: vscode.ExtensionContext): void {
  extensionUri = context.extensionUri;
  context.subscriptions.push(
    vscode.commands.registerCommand('mdRenderedDiff.open', openRenderedDiff),
    vscode.commands.registerCommand('mdRenderedDiff.selectBaseRef', selectBaseRefCommand)
  );
}

export function deactivate(): void {
  for (const session of sessions.values()) {
    session.panel.dispose();
  }
  sessions.clear();
}
