// INV-TRUTH-247: the two refusals of the AI provider. The backend sends the stable name
// as `error.message` of its envelope (`error.code` is only the status fallback).

export const UNAVAILABLE_STATES = {
  GEMINI_NOT_CONFIGURED: {
    title: 'AI insights are not set up',
    detail: 'No AI account is configured for this platform, so no insights are shown.',
    canRetry: false,
  },
  GEMINI_UNAVAILABLE: {
    title: 'AI insights are temporarily unavailable',
    detail: 'The AI service did not answer, so no insights are shown. Try again later.',
    canRetry: true,
  },
} as const;

export type InsightsRefusal = keyof typeof UNAVAILABLE_STATES;

const property = (value: unknown, key: string): unknown =>
  typeof value === 'object' && value !== null ? Reflect.get(value, key) : undefined;

export function insightsRefusal(error: unknown): InsightsRefusal | null {
  const message = property(property(property(property(error, 'response'), 'data'), 'error'), 'message');
  if (message === 'GEMINI_NOT_CONFIGURED' || message === 'GEMINI_UNAVAILABLE') return message;
  return null;
}
