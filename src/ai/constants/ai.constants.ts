export const AI_PROVIDER_OPENAI = 'openai';
export const AI_PROVIDER_ANTHROPIC = 'anthropic';
export const AI_PROVIDER_GEMINI = 'gemini';
export const AI_PROVIDER_MOCK = 'mock';

export const AI_PROVIDER_LIST = [
  AI_PROVIDER_OPENAI,
  AI_PROVIDER_ANTHROPIC,
  AI_PROVIDER_GEMINI,
  AI_PROVIDER_MOCK,
] as const;

export type AIProviderName = (typeof AI_PROVIDER_LIST)[number];

export const DEFAULT_AI_PROVIDER = AI_PROVIDER_ANTHROPIC;
export const DEFAULT_AI_FALLBACK_ORDER: AIProviderName[] = [
  AI_PROVIDER_ANTHROPIC,
  AI_PROVIDER_GEMINI,
  AI_PROVIDER_OPENAI,
];

export const OPENAI_MODEL_MAP = {
  'gpt-4o': 'gpt-4o-mini',
  'gpt-4-turbo': 'gpt-4o-mini',
} as const;

export const ANTHROPIC_MODEL_MAP = {
  'claude-3.5-sonnet': 'claude-3-5-sonnet-20241022',
  'claude-3-opus': 'claude-3-opus-20240229',
} as const;

export const GEMINI_MODEL_MAP = {
  'gemini-1.5-pro': 'gemini-1.5-pro',
  'gemini-flash': 'gemini-1.5-flash',
} as const;

export const AI_DEFAULT_TIMEOUT_MS = 30000;
