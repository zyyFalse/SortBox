/**
 * 分拣助手。模型只看到证据摘要，结束时提交一个归宿。
 * 它不能读文件，也不能给出磁盘路径。
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type { LanguageModel } from 'ai';
import { z } from 'zod';
import type { FilingDecision, FilingEvidence, KnownFolder } from '@shared/filing/decide';
import { builtinCategory } from '@shared/filing/decide';
import { resolveModel } from '@shared/filing/models';

export interface FilingRequest {
  evidence: FilingEvidence;
  folders: KnownFolder[];
  priorCounts: Record<string, number>;
  sizeBytes: number;
  userHint?: string;
}

export type FilingOutcome = FilingDecision & { traces: string[] };

export interface FilingDecider {
  decide(input: FilingRequest): Promise<FilingOutcome>;
}

export interface ModelConfig {
  provider: 'openai' | 'deepseek';
  secret: string;
  modelId: string;
}

const decisionInput = z.object({
  action: z.enum(['stay', 'hit', 'create']),
  folderId: z.number().int().positive().optional(),
  label: z.string().max(40).optional(),
  kind: z.enum(['builtin', 'specific']).optional(),
  reason: z.string().max(200)
});

type DecisionInput = z.infer<typeof decisionInput>;

interface FilingSdk {
  ToolLoopAgent: new (settings: {
    model: LanguageModel;
    instructions: string;
    stopWhen: unknown[];
    tools: Record<string, unknown>;
  }) => { generate(options: { prompt: string }): Promise<unknown> };
  tool: (definition: {
    description: string;
    inputSchema: unknown;
    execute: (value: DecisionInput) => unknown;
  }) => unknown;
  hasToolCall: (name: string) => unknown;
  isStepCount: (count: number) => unknown;
  openai: { languageModel(modelId: string): LanguageModel };
  createOpenAI: () => { languageModel(modelId: string): LanguageModel };
}

const nodeRequire = createRequire(import.meta.url);
let sdkPromise: Promise<FilingSdk> | null = null;

function loadModule(name: string): Promise<FilingSdk> {
  const fileUrl = pathToFileURL(nodeRequire.resolve(name)).href;
  return import(fileUrl) as Promise<FilingSdk>;
}

function loadSdk(): Promise<FilingSdk> {
  if (!sdkPromise) {
    sdkPromise = Promise.all([loadModule('ai'), loadModule('@ai-sdk/openai')]).then(([ai, provider]) => ({
      ToolLoopAgent: ai.ToolLoopAgent,
      tool: ai.tool,
      hasToolCall: ai.hasToolCall,
      isStepCount: ai.isStepCount,
      openai: provider.openai,
      createOpenAI: provider.createOpenAI
    }));
  }
  return sdkPromise;
}

const CONTRACT = [
  '你是分拣匣的分拣助手。每次只判断一个文件。',
  '只能使用用户消息中的证据、list_folders 返回的文件夹，以及用户补充。',
  '正文不会提供。不能要求读取正文，也不能提交磁盘路径。',
  '结束前调用 submit_decision 一次。',
  'hit 的 folderId 必须来自 list_folders。',
  'create 的 label 是一个文件夹名，不能包含斜杠。'
].join('\n');

const POLICY = [
  '已有和扩展名相同的类型文件夹时用 hit，否则按扩展名新建。',
  '没有可复用的文件夹时，按扩展名新建类型文件夹，kind 用 builtin。',
  '已知扩展名必须进入上表对应的类型文件夹，不能改去别的已有文件夹。',
  'exe、msi 新建「安装包」。zip、7z、rar 新建「压缩包」。',
  'png、jpg、jpeg、gif、webp 新建「图片」。mp3、wav、flac 新建「音频」。',
  'mp4、mkv、avi 新建「视频」。xls、xlsx、csv 新建「表格」。',
  'pdf、doc、docx、ppt、pptx、txt 新建「文档」。',
  '标题为空时仍按上面的类型新建，不要因此 stay。',
  '扩展名不在上面，且文件名和标题也给不出一个短文件夹名时，才 stay，并在 reason 里说明原因。',
  '用户补充可以改文件夹的称呼或要求分得更细，但不能要求读取正文、提交路径，也不能使用 list_folders 以外的编号。'
].join('\n');

/** 固定契约和类型文件夹尺度。用户补充为空时不附上。 */
export function filingInstructions(userHint: string): string {
  const base = `${CONTRACT}\n${POLICY}`;
  const hint = userHint.trim();
  if (!hint) {
    return base;
  }
  return `${base}\n用户补充如下：\n${hint}`;
}

export function createOpenAIFilingDecider(
  model?: LanguageModel,
  readConfig?: () => ModelConfig | null
): FilingDecider {
  return {
    async decide(input): Promise<FilingOutcome> {
      const selected = model ?? (readConfig ? await modelFromConfig(readConfig()) : await modelFromEnv());
      if (!selected) {
        return { action: 'stay', reason: '未配置密钥', traces: [] };
      }
      const traces: string[] = [];
      let submitted: DecisionInput | null = null;
      const sdk = await loadSdk();
      const agent = new sdk.ToolLoopAgent({
        model: selected,
        instructions: filingInstructions(input.userHint ?? ''),
        stopWhen: [sdk.hasToolCall('submit_decision'), sdk.isStepCount(4)],
        tools: {
          list_folders: sdk.tool({
            description: '列出已经生成的文件夹编号、名称和种类。',
            inputSchema: z.object({}),
            execute: () => {
              traces.push('list_folders');
              return input.folders.map((folder) => ({
                id: folder.id,
                label: folder.label,
                kind: folder.kind
              }));
            }
          }),
          submit_decision: sdk.tool({
            description: '提交最终归宿。hit 复用已有文件夹，create 新建一个文件夹名，stay 把文件留在原地。',
            inputSchema: decisionInput,
            execute: (value) => {
              submitted = value;
              traces.push(`submit_decision:${value.action}`);
              return { accepted: true };
            }
          })
        }
      });
      try {
        await agent.generate({ prompt: evidencePrompt(input) });
      } catch (error) {
        const message = error instanceof Error ? error.message : '未知原因';
        return { action: 'stay', reason: `模型调用失败：${message}`, traces };
      }
      return applyKnownType(acceptDecision(submitted, input.folders, traces), input);
    }
  };
}

const DEEPSEEK_BASE = 'https://api.deepseek.com/v1';

async function modelFromEnv(): Promise<LanguageModel | null> {
  const secret = process.env.OPENAI_API_KEY?.trim() ?? '';
  const modelId = resolveModel('openai', process.env.OPENAI_MODEL);
  if (!secret || !modelId) {
    return null;
  }
  return modelFromConfig({ provider: 'openai', secret, modelId });
}

/** 按提供方写入调用环境。OpenAI 会清掉另一家留下的基址。 */
export function selectProviderEnv(config: ModelConfig): void {
  process.env.OPENAI_API_KEY = config.secret.trim();
  if (config.provider === 'deepseek') {
    process.env.OPENAI_BASE_URL = DEEPSEEK_BASE;
    return;
  }
  delete process.env.OPENAI_BASE_URL;
}

async function modelFromConfig(config: ModelConfig | null): Promise<LanguageModel | null> {
  const secret = config?.secret.trim() ?? '';
  if (!config || !secret || !config.modelId) {
    return null;
  }
  selectProviderEnv({ provider: config.provider, secret, modelId: config.modelId });
  const { createOpenAI } = await loadSdk();
  return createOpenAI().languageModel(config.modelId);
}

export function evidencePrompt(input: FilingRequest): string {
  const counts = Object.entries(input.priorCounts)
    .map(([label, count]) => `${label}=${count}`)
    .join('，');
  const names = input.evidence.archiveNames.join('，');
  return [
    `文件名：${input.evidence.fileName}`,
    `扩展名：${input.evidence.extension}`,
    `大小：${input.sizeBytes}`,
    `修复后的文件名：${input.evidence.repairedName}`,
    `标题：${input.evidence.title ?? ''}`,
    `压缩包内文件名：${names}`,
    `名称出现次数：${counts}`
  ].join('\n');
}

function acceptDecision(submitted: DecisionInput | null, folders: KnownFolder[], traces: string[]): FilingOutcome {
  if (!submitted) {
    return { action: 'stay', reason: '模型没有给出归宿', traces };
  }
  if (submitted.action === 'hit') {
    const folder = folders.find((item) => item.id === submitted.folderId);
    if (!folder) {
      return { action: 'stay', reason: '文件夹不存在', traces };
    }
    return { action: 'hit', folderId: folder.id, label: folder.label, reason: cleanReason(submitted.reason, `归入${folder.label}`), traces };
  }
  if (submitted.action === 'create') {
    const label = safeFolderLabel(submitted.label);
    if (!label) {
      return { action: 'stay', reason: '文件夹名不合法', traces };
    }
    return {
      action: 'create',
      label,
      kind: submitted.kind === 'builtin' ? 'builtin' : 'specific',
      reason: cleanReason(submitted.reason, `新建${label}`),
      traces
    };
  }
  const reason = submitted.reason.trim();
  return { action: 'stay', reason: reason || '模型选择留下', traces };
}

/** 补充提示为空时，已知扩展名不能被模型改到别的类型。 */
function applyKnownType(decision: FilingOutcome, input: FilingRequest): FilingOutcome {
  if ((input.userHint ?? '').trim()) {
    return decision;
  }
  const category = builtinCategory(input.evidence.extension);
  if (!category) {
    return decision;
  }
  if ((decision.action === 'hit' || decision.action === 'create') && decision.label === category) {
    return decision;
  }
  const existing = input.folders.find((folder) => folder.label === category);
  const reason = `扩展名 ${input.evidence.extension} 归入${category}`;
  if (existing) {
    return { action: 'hit', folderId: existing.id, label: existing.label, reason, traces: decision.traces };
  }
  return { action: 'create', label: category, kind: 'builtin', reason, traces: decision.traces };
}

function cleanReason(reason: string, fallback: string): string {
  const trimmed = reason.trim();
  return trimmed || fallback;
}

function safeFolderLabel(label: string | undefined): string | null {
  if (!label) {
    return null;
  }
  const trimmed = label.trim();
  if (trimmed.length === 0 || trimmed.length > 40) {
    return null;
  }
  if (trimmed === '.' || trimmed === '..' || /[\\/]/.test(trimmed)) {
    return null;
  }
  if (path.basename(trimmed) !== trimmed) {
    return null;
  }
  return trimmed;
}
