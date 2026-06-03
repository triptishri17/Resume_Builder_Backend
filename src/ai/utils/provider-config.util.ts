import { ConfigService } from '@nestjs/config';

const PLACEHOLDER_FRAGMENTS = [
  'your-',
  'sk-your',
  'sk_test_your',
  'placeholder',
  'change-in-production',
  'xxx',
  'not-configured',
];

export const isUsableApiKey = (key?: string | null): boolean => {
  if (!key || typeof key !== 'string') return false;
  const trimmed = key.trim();
  if (trimmed.length < 12) return false;
  const lower = trimmed.toLowerCase();
  return !PLACEHOLDER_FRAGMENTS.some((fragment) => lower.includes(fragment));
};

export const resolveApiKey = (configService: ConfigService, paths: string[]): string | undefined => {
  for (const path of paths) {
    const value = configService.get<string>(path);
    if (isUsableApiKey(value)) {
      return value.trim();
    }
  }
  return undefined;
};
