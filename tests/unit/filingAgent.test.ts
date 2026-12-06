import { MockLanguageModelV4 } from 'ai/test';
import { describe, expect, it } from 'vitest';
import { createOpenAIFilingDecider, evidencePrompt, filingInstructions, selectProviderEnv, type FilingRequest } from '../../src/main/agent/filingAgent';

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 5, text: 5, reasoning: undefined }
};

function request(): FilingRequest {
  return {
    evidence: {
      fileName: '课件.pdf',
      extension: 'pdf',
      repairedName: '课件.pdf',
      title: '课件',
      archiveNames: []
    },
    folders: [{ id: 7, label: '文档', kind: 'builtin', createdAt: 1 }],
    priorCounts: { 课件: 1 },
    sizeBytes: 12
  };
}

function toolCall(toolName: string, input: string, toolCallId: string): {
  content: Array<{ type: 'tool-call'; toolCallId: string; toolName: string; input: string }>;
  finishReason: { unified: 'tool-calls'; raw: undefined };
  usage: typeof usage;
  warnings: [];
} {
  return {
    content: [{ type: 'tool-call' as const, toolCallId, toolName, input }],
    finishReason: { unified: 'tool-calls' as const, raw: undefined },
    usage,
    warnings: []
  };
}

describe('filing agent', () => {
  it('tells the model to create a type folder and includes a user hint only when one is written', () => {
    const base = filingInstructions('');
    expect(base).toContain('没有可复用的文件夹时，按扩展名新建类型文件夹');
    expect(base).toContain('pdf、doc、docx、ppt、pptx、txt 新建「文档」');
    expect(base).not.toContain('用户补充如下');
    const hinted = filingInstructions('  发票放进财务  ');
    expect(hinted.startsWith(base)).toBe(true);
    expect(hinted).toContain('用户补充如下：\n发票放进财务');
    expect(base).toContain('不能改去别的已有文件夹');
    expect(evidencePrompt(request())).not.toContain('正文');
  });

  it('sends a zip to the archive folder when the model picks documents', async () => {
    const model = new MockLanguageModelV4({
      doGenerate: [toolCall('submit_decision', '{"action":"hit","folderId":3,"label":"文档","reason":"文件名里有文件"}', 'call-1')]
    });
    const input = request();
    input.evidence = {
      fileName: '原版包含起源（直接解压到DATA文件）.zip',
      extension: 'zip',
      repairedName: '原版包含起源（直接解压到DATA文件）.zip',
      title: null,
      archiveNames: []
    };
    input.folders = [
      { id: 3, label: '文档', kind: 'builtin', createdAt: 1 },
      { id: 8, label: '压缩包', kind: 'builtin', createdAt: 2 }
    ];
    const decision = await createOpenAIFilingDecider(model).decide(input);
    expect(decision).toMatchObject({ action: 'hit', folderId: 8, label: '压缩包' });
  });

  it('sends the type-folder instructions together with a written user hint', async () => {
    const model = new MockLanguageModelV4({
      doGenerate: [toolCall('submit_decision', '{"action":"create","label":"文档","kind":"builtin","reason":"pdf"}', 'call-1')]
    });
    const decision = await createOpenAIFilingDecider(model).decide({ ...request(), folders: [], userHint: '发票放进财务' });
    expect(decision).toMatchObject({ action: 'create', label: '文档', kind: 'builtin' });
    const sent = JSON.stringify(model.doGenerateCalls);
    expect(sent).toContain('没有可复用的文件夹时，按扩展名新建类型文件夹');
    expect(sent).toContain('发票放进财务');
  });

  it('sends the evidence summary and accepts a known folder', async () => {
    const prompt = evidencePrompt(request());
    expect(prompt).toContain('课件');
    expect(prompt).not.toContain('FILE-BYTES-SENTINEL');
    const model = new MockLanguageModelV4({
      doGenerate: [
        toolCall('list_folders', '{}', 'call-1'),
        toolCall('submit_decision', '{"action":"hit","folderId":7,"label":"文档","reason":"标题是课件"}', 'call-2')
      ]
    });
    const decision = await createOpenAIFilingDecider(model).decide(request());
    expect(decision).toMatchObject({ action: 'hit', folderId: 7, label: '文档' });
    expect(decision.traces).toEqual(['list_folders', 'submit_decision:hit']);
    const sent = JSON.stringify(model.doGenerateCalls);
    expect(sent).toContain('课件');
    expect(sent).not.toContain('FILE-BYTES-SENTINEL');
  });

  it('leaves the file when the folder id or the new name is unusable', async () => {
    const unknown = request();
    unknown.evidence = { ...unknown.evidence, extension: 'xyz' };
    const missing = new MockLanguageModelV4({
      doGenerate: [toolCall('submit_decision', '{"action":"hit","folderId":99,"reason":"猜的"}', 'call-1')]
    });
    const missed = await createOpenAIFilingDecider(missing).decide(unknown);
    expect(missed).toMatchObject({ action: 'stay', reason: '文件夹不存在' });

    const escaped = new MockLanguageModelV4({
      doGenerate: [toolCall('submit_decision', '{"action":"create","label":"../outside","kind":"specific","reason":"新建"}', 'call-1')]
    });
    const rejected = await createOpenAIFilingDecider(escaped).decide(unknown);
    expect(rejected).toMatchObject({ action: 'stay', reason: '文件夹名不合法' });
  });

  it('stays when the key is missing or the model call fails', async () => {
    const saved = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    const missing = await createOpenAIFilingDecider().decide(request());
    expect(missing).toMatchObject({ action: 'stay', reason: '未配置密钥' });
    if (saved === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = saved;
    }

    const model = new MockLanguageModelV4({
      doGenerate: (): Promise<never> => Promise.reject(new Error('down'))
    });
    const failed = await createOpenAIFilingDecider(model).decide(request());
    expect(failed.action).toBe('stay');
    if (failed.action === 'stay') {
      expect(failed.reason).toContain('模型调用失败');
    }
  });

  it('does not borrow the other provider secret', async () => {
    const savedKey = process.env.OPENAI_API_KEY;
    const savedBase = process.env.OPENAI_BASE_URL;
    const savedDeep = process.env.DEEPSEEK_API_KEY;
    process.env.OPENAI_API_KEY = 'openai-secret';
    process.env.DEEPSEEK_API_KEY = 'deepseek-env';
    const stayed = await createOpenAIFilingDecider(undefined, () => ({
      provider: 'deepseek',
      secret: '',
      modelId: 'deepseek-chat'
    })).decide(request());
    expect(stayed).toMatchObject({ action: 'stay' });
    expect(process.env.OPENAI_API_KEY).toBe('openai-secret');
    selectProviderEnv({ provider: 'deepseek', secret: 'deepseek-secret', modelId: 'deepseek-chat' });
    expect(process.env.OPENAI_API_KEY).toBe('deepseek-secret');
    expect(process.env.OPENAI_BASE_URL).toContain('deepseek');
    selectProviderEnv({ provider: 'openai', secret: 'openai-secret', modelId: 'gpt-5.4-mini' });
    expect(process.env.OPENAI_API_KEY).toBe('openai-secret');
    expect(process.env.OPENAI_BASE_URL).toBeUndefined();
    if (savedKey === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = savedKey;
    }
    if (savedBase === undefined) {
      delete process.env.OPENAI_BASE_URL;
    } else {
      process.env.OPENAI_BASE_URL = savedBase;
    }
    if (savedDeep === undefined) {
      delete process.env.DEEPSEEK_API_KEY;
    } else {
      process.env.DEEPSEEK_API_KEY = savedDeep;
    }
  });
});
