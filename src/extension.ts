import * as fs from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { explainBlockChange } from './aiExplain';
import { BaseRef, getBaseBinaryFile, getBaseContent, getRepoRoot, listGitRefOptions } from './git';
import { MermaidViewMode, renderMarkdownDiff, renderMarkdownFragment } from './markdownDiff';
import { buildReviewPrompt, FileReviewState, ReviewComment } from './reviewComments';
import { buildWebviewHtml, PreviewTheme, ViewMode } from './webview';

function getConfig() {
  const cfg = vscode.workspace.getConfiguration('mdRenderedDiff');
  const viewMode = cfg.get<string>('defaultViewMode', 'inline');
  const mermaidView = cfg.get<string>('defaultMermaidView', 'both');
  const previewTheme = cfg.get<string>('previewTheme', 'auto');
  const openLocation = cfg.get<string>('openLocation', 'active');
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
    openLocation: (openLocation === 'beside' ? 'beside' : 'active') as 'active' | 'beside',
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
  reviewOpen: boolean;
  baseRef: BaseRef;
  relativePath: string;
  baseRefLabel: string;
  reviewState: FileReviewState;
  localResourceRoots: vscode.Uri[];
  disposables: vscode.Disposable[];
  timer?: NodeJS.Timeout;
}

const sessions = new Map<string, PanelSession>();
let extensionUri: vscode.Uri;
let extensionContext: vscode.ExtensionContext | undefined;

function reviewStorageKey(fsPath: string): string {
  return `mdRenderedDiff.review.${fsPath}`;
}

function loadReviewState(fsPath: string): FileReviewState {
  const saved = extensionContext?.workspaceState.get<FileReviewState>(reviewStorageKey(fsPath));
  if (saved && Array.isArray(saved.comments)) {
    return {
      comments: saved.comments,
      generalNote: typeof saved.generalNote === 'string' ? saved.generalNote : '',
    };
  }
  return { comments: [], generalNote: '' };
}

function saveReviewState(fsPath: string, state: FileReviewState): void {
  void extensionContext?.workspaceState.update(reviewStorageKey(fsPath), state);
}

function normalizeToFileUri(uri: vscode.Uri | undefined): vscode.Uri | undefined {
  if (!uri) {
    return undefined;
  }
  if (uri.scheme === 'file') {
    return uri;
  }
  if (uri.fsPath) {
    return vscode.Uri.file(uri.fsPath);
  }
  return undefined;
}

function resolveTargetUri(arg?: unknown): vscode.Uri | undefined {
  if (arg instanceof vscode.Uri) {
    return normalizeToFileUri(arg);
  }
  if (arg && typeof arg === 'object' && 'resourceUri' in arg) {
    const candidate = (arg as { resourceUri?: unknown }).resourceUri;
    if (candidate instanceof vscode.Uri) {
      return normalizeToFileUri(candidate);
    }
  }
  return normalizeToFileUri(vscode.window.activeTextEditor?.document.uri);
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

function safeDecodeUriComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function ensureResourceRoot(session: PanelSession, dirPath: string): void {
  const normalized = path.resolve(dirPath);
  if (session.localResourceRoots.some((u) => path.resolve(u.fsPath) === normalized)) {
    return;
  }
  session.localResourceRoots.push(vscode.Uri.file(normalized));
  session.panel.webview.options = {
    enableScripts: true,
    localResourceRoots: session.localResourceRoots,
  };
}

function createImageResolver(
  filePath: string,
  webview: vscode.Webview,
  session?: PanelSession
): (src: string) => string {
  const fileDir = path.dirname(filePath);
  return (src: string) => {
    if (!isLocalImageSrc(src)) {
      return src;
    }
    const cleanSrc = safeDecodeUriComponent(src.split('?')[0].split('#')[0]);
    const resolved = path.isAbsolute(cleanSrc) ? cleanSrc : path.resolve(fileDir, cleanSrc);
    if (session) {
      ensureResourceRoot(session, path.dirname(resolved));
    }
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
    const newImageResolver = createImageResolver(filePath, session.panel.webview, session);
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

    session.relativePath = baseResult.relativePath;
    session.baseRefLabel = baseResult.refLabel;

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
      reviewOpen: session.reviewOpen,
      cspSource: session.panel.webview.cspSource,
      mermaidScriptUri,
      katexCssUri,
      baseMarkdown: baseResult.content,
      currentMarkdown: currentContent,
      reviewState: session.reviewState,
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

async function applyBlockEdit(
  session: PanelSession,
  startLine: number,
  endLine: number,
  newText: string
): Promise<void> {
  const doc = await vscode.workspace.openTextDocument(session.uri);
  const wasDirty = doc.isDirty;
  const lineCount = doc.lineCount;
  const safeStart = Math.max(0, Math.min(startLine, lineCount));
  const safeEnd = Math.max(safeStart, Math.min(endLine, lineCount));

  const startPos = new vscode.Position(safeStart, 0);
  let endPos: vscode.Position;
  let replacement = newText.replace(/\r\n/g, '\n');

  if (safeEnd < lineCount) {
    endPos = new vscode.Position(safeEnd, 0);
    if (replacement.length > 0 && !replacement.endsWith('\n')) {
      replacement += '\n';
    }
  } else {
    const lastLine = Math.max(0, lineCount - 1);
    endPos = new vscode.Position(lastLine, doc.lineAt(lastLine).text.length);
    if (replacement.endsWith('\n') && !doc.getText().endsWith('\n')) {
      replacement = replacement.slice(0, -1);
    }
  }

  const edit = new vscode.WorkspaceEdit();
  edit.replace(session.uri, new vscode.Range(startPos, endPos), replacement);
  const ok = await vscode.workspace.applyEdit(edit);
  if (!ok) {
    vscode.window.showErrorMessage('Failed to apply edit to Markdown file.');
    return;
  }
  if (!wasDirty) {
    await doc.save();
  }
  await updatePanel(session);
}

async function pickImageForSession(session: PanelSession, requestId: string): Promise<void> {
  const fileDir = path.dirname(session.uri.fsPath);
  const picked = await vscode.window.showOpenDialog({
    canSelectFiles: true,
    canSelectFolders: false,
    canSelectMany: false,
    defaultUri: vscode.Uri.file(fileDir),
    title: 'Select Image to Insert / Replace',
    filters: {
      Images: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'avif'],
    },
  });

  if (!picked || picked.length === 0) {
    return;
  }

  const chosenPath = picked[0].fsPath;
  ensureResourceRoot(session, path.dirname(chosenPath));
  const rawRelPath = path.relative(fileDir, chosenPath).split(path.sep).join('/');
  const relPath = rawRelPath.replace(/ /g, '%20');
  const fileName = path.basename(chosenPath, path.extname(chosenPath));

  await session.panel.webview.postMessage({
    type: 'imagePicked',
    requestId,
    relativePath: relPath,
    fileName,
  });
}

async function openRenderedDiff(arg?: unknown): Promise<void> {
  const uri = resolveTargetUri(arg);
  if (!uri || uri.scheme !== 'file') {
    vscode.window.showWarningMessage('Open a local Markdown (.md) file first.');
    return;
  }
  const ext = path.extname(uri.fsPath).toLowerCase();
  if (ext !== '.md' && ext !== '.markdown' && ext !== '.mdx') {
    vscode.window.showInformationMessage(
      'Markdown Rich Diff Preview only supports Markdown (.md, .markdown, .mdx) files.'
    );
    return;
  }

  const cfg = getConfig();
  const targetColumn =
    cfg.openLocation === 'beside' ? vscode.ViewColumn.Beside : vscode.ViewColumn.Active;

  const key = uri.fsPath;
  const existing = sessions.get(key);
  if (existing) {
    existing.panel.reveal(targetColumn);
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
    targetColumn,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots,
    }
  );

  const initialReviewState = loadReviewState(key);

  const session: PanelSession = {
    uri,
    panel,
    mode: cfg.defaultViewMode,
    previewTheme: cfg.previewTheme,
    onlyChanges: cfg.defaultOnlyChanges,
    tocOpen: cfg.defaultShowToc,
    reviewOpen: initialReviewState.comments.length > 0,
    baseRef: { kind: 'head' },
    relativePath: fileName,
    baseRefLabel: 'HEAD',
    reviewState: initialReviewState,
    localResourceRoots,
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
        reviewOpen?: boolean;
        startLine?: number;
        endLine?: number;
        newText?: string;
        requestId?: string;
        markdown?: string;
        reviewState?: FileReviewState;
        comments?: ReviewComment[];
        generalNote?: string;
        includeResolved?: boolean;
        blockKey?: string;
        kind?: 'added' | 'removed' | 'modified' | 'equal';
        blockTag?: string;
        heading?: string;
        oldMarkdown?: string;
        newMarkdown?: string;
        text?: string;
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
          if (typeof msg.reviewOpen === 'boolean') {
            session.reviewOpen = msg.reviewOpen;
          }
        } else if (msg.type === 'refresh') {
          void updatePanel(session);
        } else if (msg.type === 'selectBaseRef') {
          void promptBaseRef(session);
        } else if (
          msg.type === 'applyBlockEdit' &&
          typeof msg.startLine === 'number' &&
          typeof msg.endLine === 'number' &&
          typeof msg.newText === 'string'
        ) {
          void applyBlockEdit(session, msg.startLine, msg.endLine, msg.newText);
        } else if (msg.type === 'pickImage' && typeof msg.requestId === 'string') {
          void pickImageForSession(session, msg.requestId);
        } else if (
          msg.type === 'previewBlock' &&
          typeof msg.requestId === 'string' &&
          typeof msg.markdown === 'string'
        ) {
          const rendered = renderMarkdownFragment(msg.markdown, {
            resolveImageSrc: createImageResolver(session.uri.fsPath, session.panel.webview, session),
          });
          void session.panel.webview.postMessage({
            type: 'blockPreviewResult',
            requestId: msg.requestId,
            html: rendered.html,
            hasMermaid: rendered.hasMermaid,
          });
        } else if (msg.type === 'reviewStateChanged' && msg.reviewState) {
          const nextState: FileReviewState = {
            comments: Array.isArray(msg.reviewState.comments) ? msg.reviewState.comments : [],
            generalNote:
              typeof msg.reviewState.generalNote === 'string' ? msg.reviewState.generalNote : '',
          };
          session.reviewState = nextState;
          saveReviewState(key, nextState);
        } else if (msg.type === 'copyReviewPrompt') {
          const prompt = buildReviewPrompt({
            relativePath: session.relativePath,
            baseRefLabel: session.baseRefLabel,
            comments: msg.comments ?? session.reviewState.comments,
            generalNote: msg.generalNote ?? session.reviewState.generalNote,
            includeResolved: Boolean(msg.includeResolved),
          });
          if (!prompt) {
            vscode.window.showInformationMessage('Add at least one review comment or general note first.');
            return;
          }
          void vscode.env.clipboard.writeText(prompt).then(() => {
            void session.panel.webview.postMessage({
              type: 'reviewPromptCopied',
              prompt,
            });
            vscode.window.showInformationMessage(
              'Review prompt copied to clipboard — paste it into your AI agent.'
            );
          });
        } else if (msg.type === 'requestReviewPromptPreview') {
          const prompt = buildReviewPrompt({
            relativePath: session.relativePath,
            baseRefLabel: session.baseRefLabel,
            comments: msg.comments ?? session.reviewState.comments,
            generalNote: msg.generalNote ?? session.reviewState.generalNote,
            includeResolved: Boolean(msg.includeResolved),
          });
          void session.panel.webview.postMessage({
            type: 'reviewPromptPreview',
            prompt,
          });
        } else if (msg.type === 'explainBlock' && typeof msg.requestId === 'string') {
          const reqId = msg.requestId;
          const blockKey = msg.blockKey ?? '';
          void (async () => {
            try {
              const result = await explainBlockChange(
                {
                  relativePath: session.relativePath,
                  baseRefLabel: session.baseRefLabel,
                  kind: msg.kind ?? 'modified',
                  blockTag: msg.blockTag,
                  heading: msg.heading,
                  oldMarkdown: msg.oldMarkdown ?? '',
                  newMarkdown: msg.newMarkdown ?? '',
                },
                (chunk) => {
                  void session.panel.webview.postMessage({
                    type: 'explainChunk',
                    requestId: reqId,
                    blockKey,
                    chunk,
                  });
                }
              );
              void session.panel.webview.postMessage({
                type: 'explainDone',
                requestId: reqId,
                blockKey,
                explanation: result.explanation,
                providerLabel: result.providerLabel,
                cached: result.cached,
              });
            } catch (err) {
              const message = err instanceof Error ? err.message : String(err);
              void session.panel.webview.postMessage({
                type: 'explainError',
                requestId: reqId,
                blockKey,
                error: message,
              });
            }
          })();
        } else if (msg.type === 'openAiSettings') {
          void vscode.commands.executeCommand('workbench.action.openSettings', 'mdRenderedDiff.ai');
        } else if (msg.type === 'copyText' && typeof msg.text === 'string') {
          void vscode.env.clipboard.writeText(msg.text).then(() => {
            vscode.window.showInformationMessage('Copied to clipboard.');
          });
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
  extensionContext = context;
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
