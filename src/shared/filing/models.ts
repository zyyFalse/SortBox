/** 设置页可选的两家模型。 */

export const DEFAULT_PROVIDER = 'openai';

export const DEFAULT_MODEL_ID = 'gpt-5.4-mini';

export const DEFAULT_DEEPSEEK_MODEL_ID = 'deepseek-chat';

export const MODEL_CHOICES = [
  { id: 'gpt-5.4-mini', label: 'gpt-5.4-mini（默认，适合日常整理）' },
  { id: 'gpt-5.4', label: 'gpt-5.4' },
  { id: 'gpt-4.1-mini', label: 'gpt-4.1-mini' },
  { id: 'gpt-4o-mini', label: 'gpt-4o-mini' }
] as const;

export const DEEPSEEK_CHOICES = [
  { id: 'deepseek-chat', label: 'deepseek-chat' },
  { id: 'deepseek-reasoner', label: 'deepseek-reasoner' }
] as const;

export type ModelProvider = 'openai' | 'deepseek';

export interface ModelSettings {
  provider: ModelProvider;
  modelId: string;
  secret: string;
  hint: string;
  choices: Array<{ id: string; label: string }>;
}

export function modelChoices(provider: string): Array<{ id: string; label: string }> {
  if (provider === 'deepseek') {
    return DEEPSEEK_CHOICES.map((choice) => ({ id: choice.id, label: choice.label }));
  }
  return MODEL_CHOICES.map((choice) => ({ id: choice.id, label: choice.label }));
}

/** 空编号用该家默认。不在列表里则返回 null，不改到另一家。 */
export function resolveModel(provider: string, modelId: string | null | undefined): string | null {
  const choices = modelChoices(provider === 'deepseek' ? 'deepseek' : 'openai');
  const trimmed = modelId?.trim() ?? '';
  if (!trimmed) {
    return choices[0]?.id ?? null;
  }
  return choices.find((choice) => choice.id === trimmed)?.id ?? null;
}

export function chooseModel(modelId: string | null | undefined): string {
  return resolveModel('openai', modelId) ?? DEFAULT_MODEL_ID;
}
