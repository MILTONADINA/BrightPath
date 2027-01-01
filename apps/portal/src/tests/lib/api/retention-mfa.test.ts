import { expect, it, vi } from 'vitest';
import { webSession } from './backend-api-client.fixtures';
import { backendApi } from '@/lib/api/backend-api-client';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';

vi.mock('@/lib/web-session/session-mode', () => ({ isBffSessionMode: () => true }));

it('AC3 MFA_REQUIRED opens one dialog and retries the same retention intent once', async () => {
  const dialog = vi.fn(async () => true);
  const unregister = registerStepUpHandler(dialog);
  const sends: unknown[] = [];
  webSession.csrf = 'test-1';
  try {
    const body = { intent_id: 'idem-0001' };
    await backendApi.post('/sync/retention-rules/publish', body, {
      headers: { 'Idempotency-Key': body.intent_id },
      adapter: async (config) => {
        sends.push([config.headers.get('Idempotency-Key'), config.data]);
        if (sends.length === 1) throw { config, response: { status: 403, data: { error: { code: 'MFA_REQUIRED' } } } };
        return { config, status: 201, statusText: 'Created', data: {}, headers: { 'content-type': 'application/json' } };
      },
    });
    expect(dialog).toHaveBeenCalledTimes(1);
    expect(sends).toEqual(Array(2).fill([body.intent_id, JSON.stringify(body)]));
  } finally {
    unregister();
  }
});
