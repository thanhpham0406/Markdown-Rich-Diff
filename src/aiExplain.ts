import * as crypto from 'crypto';
import * as vscode from 'vscode';

export type AiProviderMode = 'auto' | 'vscode' | 'openai-compatible';

export interface AiExplainConfig {
  provider: AiProviderMode;
  endpoint: string;
  model: string;
  apiKey: string;
  language: string;
}

export interface ExplainChangeRequest {
  relativePath: string;
  baseRefLabel: string;
  kind: 'added' | 'removed' | 'modified' | 'equal';
  blockTag?: string;
  heading?: string;
  oldMarkdown: string;
  newMarkdown: string;
}

export interface ExplainChangeResult {
  explanation: string;
  providerLabel: string;
  cached: boolean;
}

interface VsCodeLmMessage {
  role: number;
  content: string;
}

interface VsCodeLmModel {
  id?: string;
  name?: string;
  vendor?: string;
  family?: string;
  sendRequest(
    messages: VsCodeLmMessage[],
    options?: Record<string, unknown>,
    token?: vscode.CancellationToken
  ): Promise<{ text: AsyncIterable<string> }>;
}

interface VsCodeLmApi {
  selectChatModels(selector?: Record<string, unknown>): Promise<VsCodeLmModel[]>;
}

interface VsCodeLmMessageFactory {
  User(content: string): VsCodeLmMessage;
}

const explainCache = new Map<string, { explanation: string; providerLabel: string }>();

export function getAiExplainConfig(): AiExplainConfig {
  const cfg = vscode.workspace.getConfiguration('mdRenderedDiff');
  const rawProvider = cfg.get<string>('aiProvider', 'auto');
  const provider: AiProviderMode =
    rawProvider === 'vscode' || rawProvider === 'openai-compatible' ? rawProvider : 'auto';
  return {
    provider,
    endpoint: cfg.get<string>('aiEndpoint', 'http://localhost:11434/v1/chat/completions').trim(),
    model: cfg.get<string>('aiModel', '').trim(),
    apiKey: cfg.get<string>('aiApiKey', '').trim(),
    language: cfg.get<string>('aiLanguage', 'auto').trim() || 'auto',
  };
}

function getCacheKey(req: ExplainChangeRequest, cfg: AiExplainConfig): string {
  const hash = crypto.createHash('sha256');
  hash.update(
    JSON.stringify({
      provider: cfg.provider,
      endpoint: cfg.endpoint,
      model: cfg.model,
      language: cfg.language,
      kind: req.kind,
      blockTag: req.blockTag ?? '',
      oldMarkdown: req.oldMarkdown,
      newMarkdown: req.newMarkdown,
    })
  );
  return hash.digest('hex');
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

export function buildExplainPrompt(req: ExplainChangeRequest, language: string): {
  system: string;
  user: string;
} {
  const langInstruction =
    language && language.toLowerCase() !== 'auto'
      ? `Write your explanation in ${language}.`
      : 'Write your explanation in the same language as the Markdown document content.';

  let domainHint = '';
  if (req.blockTag === 'mermaid') {
    domainHint =
      'This block is a Mermaid diagram. Explain the architectural/flow differences clearly (nodes, edges, branches, or actors added/removed/changed) rather than describing Mermaid syntax.';
  } else if (req.blockTag === 'table') {
    domainHint =
      'This block is a Markdown table. Highlight which rows, columns, or values changed and what that means.';
  } else if (req.blockTag === 'frontmatter') {
    domainHint = 'This block is YAML frontmatter. Summarize the metadata changes.';
  }

  const system = [
    'You are a concise technical documentation reviewer helping a developer understand a Markdown diff.',
    'Explain WHAT changed and WHY it matters in 2–4 short bullet points (or 1–2 crisp sentences for small edits).',
    'Be concrete and factual; do not invent details not present in the diff. Avoid filler or intro phrases.',
    domainHint,
    langInstruction,
  ]
    .filter(Boolean)
    .join(' ');

  const lines: string[] = [
    `File: ${req.relativePath}`,
    `Change type: ${req.kind}${req.blockTag ? ` (${req.blockTag})` : ''}`,
  ];
  if (req.heading) {
    lines.push(`Section: ${req.heading}`);
  }

  if (req.oldMarkdown.trim()) {
    const fence = chooseFence(req.oldMarkdown);
    lines.push('', `Before (${req.baseRefLabel}):`, `${fence}markdown`, req.oldMarkdown.trim(), fence);
  }
  if (req.newMarkdown.trim()) {
    const fence = chooseFence(req.newMarkdown);
    lines.push('', 'After (Working Tree):', `${fence}markdown`, req.newMarkdown.trim(), fence);
  }

  return { system, user: lines.join('\n') };
}

async function tryVsCodeLm(
  system: string,
  user: string,
  preferredModel: string,
  onChunk?: (chunk: string) => void,
  token?: vscode.CancellationToken
): Promise<{ text: string; providerLabel: string } | null> {
  const vsAny = vscode as unknown as {
    lm?: VsCodeLmApi;
    LanguageModelChatMessage?: VsCodeLmMessageFactory;
  };
  if (!vsAny.lm || typeof vsAny.lm.selectChatModels !== 'function' || !vsAny.LanguageModelChatMessage) {
    return null;
  }

  let models: VsCodeLmModel[] = [];
  if (preferredModel) {
    models = await vsAny.lm.selectChatModels({ family: preferredModel });
  }
  if (models.length === 0) {
    models = await vsAny.lm.selectChatModels({ vendor: 'copilot' });
  }
  if (models.length === 0) {
    models = await vsAny.lm.selectChatModels();
  }
  if (models.length === 0) {
    return null;
  }

  const model = models[0];
  const combinedPrompt = `${system}\n\n${user}`;
  const messages = [vsAny.LanguageModelChatMessage.User(combinedPrompt)];
  const response = await model.sendRequest(messages, {}, token);

  let fullText = '';
  for await (const fragment of response.text) {
    if (token?.isCancellationRequested) {
      break;
    }
    fullText += fragment;
    onChunk?.(fragment);
  }

  const label = model.name || model.family || model.id || 'VS Code AI';
  return { text: fullText.trim(), providerLabel: `VS Code AI (${label})` };
}

async function callOpenAiCompatible(
  system: string,
  user: string,
  cfg: AiExplainConfig,
  onChunk?: (chunk: string) => void,
  signal?: AbortSignal
): Promise<{ text: string; providerLabel: string }> {
  if (!cfg.endpoint) {
    throw new Error(
      'No AI endpoint configured. Set `mdRenderedDiff.aiEndpoint` (e.g. Ollama `http://localhost:11434/v1/chat/completions` or OpenAI) in Settings.'
    );
  }

  const model = cfg.model || 'llama3.2';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (cfg.apiKey) {
    headers.Authorization = `Bearer ${cfg.apiKey}`;
  }

  const res = await fetch(cfg.endpoint, {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      model,
      stream: true,
      temperature: 0.2,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    const snippet = errBody.slice(0, 240).trim();
    throw new Error(
      `AI endpoint returned HTTP ${res.status}${snippet ? `: ${snippet}` : ''}`
    );
  }

  const contentType = res.headers.get('content-type') ?? '';
  let fullText = '';

  if (contentType.includes('text/event-stream') && res.body) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) {
          continue;
        }
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') {
          continue;
        }
        try {
          const parsed = JSON.parse(payload) as {
            choices?: Array<{ delta?: { content?: string }; message?: { content?: string } }>;
          };
          const chunk =
            parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.message?.content ?? '';
          if (chunk) {
            fullText += chunk;
            onChunk?.(chunk);
          }
        } catch {
          // Ignore partial or non-JSON SSE lines
        }
      }
    }
  } else {
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string }; text?: string }>;
    };
    fullText = data.choices?.[0]?.message?.content ?? data.choices?.[0]?.text ?? '';
    if (fullText) {
      onChunk?.(fullText);
    }
  }

  let hostLabel = cfg.endpoint;
  try {
    hostLabel = new URL(cfg.endpoint).host;
  } catch {
    // keep raw endpoint
  }

  return {
    text: fullText.trim(),
    providerLabel: `${model} @ ${hostLabel}`,
  };
}

export async function explainBlockChange(
  req: ExplainChangeRequest,
  onChunk?: (chunk: string) => void
): Promise<ExplainChangeResult> {
  const cfg = getAiExplainConfig();
  const cacheKey = getCacheKey(req, cfg);
  const cached = explainCache.get(cacheKey);
  if (cached) {
    return {
      explanation: cached.explanation,
      providerLabel: cached.providerLabel,
      cached: true,
    };
  }

  const { system, user } = buildExplainPrompt(req, cfg.language);

  if (cfg.provider === 'vscode') {
    const result = await tryVsCodeLm(system, user, cfg.model, onChunk);
    if (!result) {
      throw new Error(
        'VS Code Language Model API (`vscode.lm`) is not available or has no signed-in model (e.g. GitHub Copilot). Switch `mdRenderedDiff.aiProvider` to `openai-compatible` (Ollama/BYOK) in Settings.'
      );
    }
    explainCache.set(cacheKey, { explanation: result.text, providerLabel: result.providerLabel });
    return { explanation: result.text, providerLabel: result.providerLabel, cached: false };
  }

  if (cfg.provider === 'openai-compatible') {
    const result = await callOpenAiCompatible(system, user, cfg, onChunk);
    explainCache.set(cacheKey, { explanation: result.text, providerLabel: result.providerLabel });
    return { explanation: result.text, providerLabel: result.providerLabel, cached: false };
  }

  // Auto mode: try VS Code LM first, then fall back to OpenAI-compatible / Ollama
  try {
    const vsResult = await tryVsCodeLm(system, user, cfg.model, onChunk);
    if (vsResult && vsResult.text) {
      explainCache.set(cacheKey, {
        explanation: vsResult.text,
        providerLabel: vsResult.providerLabel,
      });
      return { explanation: vsResult.text, providerLabel: vsResult.providerLabel, cached: false };
    }
  } catch {
    // Fall back to OpenAI-compatible endpoint
  }

  try {
    const compatResult = await callOpenAiCompatible(system, user, cfg, onChunk);
    explainCache.set(cacheKey, {
      explanation: compatResult.text,
      providerLabel: compatResult.providerLabel,
    });
    return {
      explanation: compatResult.text,
      providerLabel: compatResult.providerLabel,
      cached: false,
    };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Could not reach VS Code AI or the fallback endpoint (${cfg.endpoint}). ${detail}. Configure Ollama or an API key in Settings → Markdown Rich Diff Preview.`
    );
  }
}
