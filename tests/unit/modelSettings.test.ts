import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createOpenAIFilingDecider } from '../../src/main/agent/filingAgent';
import { FilingApp } from '../../src/main/app/FilingApp';
import { Database } from '../../src/main/storage/sqlite/Database';
import { MODEL_CHOICES } from '@shared/filing/models';

const sample = {
  evidence: {
    fileName: 'a.pdf',
    extension: 'pdf',
    repairedName: 'a.pdf',
    title: null,
    archiveNames: []
  },
  folders: [],
  priorCounts: {},
  sizeBytes: 1
};

describe('model settings', () => {
  it('saves a supported model and keeps the secret when the next save leaves it blank', async () => {
    const savedKey = process.env.OPENAI_API_KEY;
    const savedModel = process.env.OPENAI_MODEL;
    delete process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_MODEL;
    const root = await mkdtemp(path.join(tmpdir(), 'model-settings-'));
    const db = new Database(path.join(root, 'filing.db'));
    const app = new FilingApp(db);
    const initial = await app.getModelSettings();
    expect(initial.modelId).toBe('gpt-5.4-mini');
    expect(initial.provider).toBe('openai');
    expect(initial.secret).toBe('');
    expect(initial.choices.map((choice) => choice.id)).toEqual(MODEL_CHOICES.map((choice) => choice.id));
    await app.saveModelSettings('openai', 'gpt-4o-mini', 'sk-test-value');
    const saved = await app.getModelSettings();
    expect(saved.modelId).toBe('gpt-4o-mini');
    expect(saved.secret).toBe('sk-test-value');
    await app.saveModelSettings('openai', 'gpt-5.4', '   ');
    const kept = await app.getModelSettings();
    expect(kept.modelId).toBe('gpt-5.4');
    expect(kept.secret).toBe('sk-test-value');
    await expect(app.saveModelSettings('openai', 'not-a-model', 'x')).rejects.toThrow(/不支持/);
    await app.saveModelSettings('deepseek', 'deepseek-chat', 'ds-secret');
    const deep = await app.getModelSettings();
    expect(deep.provider).toBe('deepseek');
    expect(deep.modelId).toBe('deepseek-chat');
    expect(deep.secret).toBe('ds-secret');
    expect(deep.choices.map((choice) => choice.id)).toEqual(['deepseek-chat', 'deepseek-reasoner']);
    await app.saveModelSettings('deepseek', 'deepseek-reasoner', '   ');
    const deepKept = await app.getModelSettings();
    expect(deepKept.modelId).toBe('deepseek-reasoner');
    expect(deepKept.secret).toBe('ds-secret');
    await app.saveModelSettings('openai', 'gpt-5.4', '');
    const openaiAgain = await app.getModelSettings();
    expect(openaiAgain.secret).toBe('sk-test-value');
    expect(openaiAgain.modelId).toBe('gpt-5.4');
    db.close();
    if (savedKey === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = savedKey;
    }
    if (savedModel === undefined) {
      delete process.env.OPENAI_MODEL;
    } else {
      process.env.OPENAI_MODEL = savedModel;
    }
  });

  it('stays when saved config is empty', async () => {
    const savedKey = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = 'present';
    const decision = await createOpenAIFilingDecider(undefined, () => null).decide(sample);
    expect(decision).toMatchObject({ action: 'stay', reason: '未配置密钥' });
    if (savedKey === undefined) {
      delete process.env.OPENAI_API_KEY;
    } else {
      process.env.OPENAI_API_KEY = savedKey;
    }
  });

  it('stores a filing hint and clears it when the saved text is blank', async () => {
    const root = await mkdtemp(path.join(tmpdir(), 'filing-hint-'));
    const db = new Database(path.join(root, 'filing.db'));
    const app = new FilingApp(db);
    expect((await app.getModelSettings()).hint).toBe('');
    await app.saveModelSettings('openai', 'gpt-5.4-mini', 'sk-hint', '发票放进财务');
    expect((await app.getModelSettings()).hint).toBe('发票放进财务');
    await app.saveModelSettings('openai', 'gpt-5.4-mini', '');
    expect((await app.getModelSettings()).hint).toBe('发票放进财务');
    expect((await app.getModelSettings()).secret).toBe('sk-hint');
    await app.saveModelSettings('openai', 'gpt-5.4-mini', '', '  ');
    expect((await app.getModelSettings()).hint).toBe('');
    db.close();
  });
});
