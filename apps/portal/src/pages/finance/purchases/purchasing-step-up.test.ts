import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';
import { backendApi } from '@/lib/api/backendApi';
import { sendAct } from './purchase-wire';

vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()),
  isBffSessionMode: () => true,
}));
vi.mock('@/lib/api/auth/web-session', async (actual) => ({
  ...(await actual<typeof import('@/lib/api/auth/web-session')>()),
  currentCsrfToken: () => 'csrf-token',
}));

const sent: InternalAxiosRequestConfig[] = [];
const confirm = vi.fn<(purpose: string) => Promise<boolean>>();
const original = backendApi.defaults.adapter;
let unregister: () => void;

beforeEach(() => {
  sent.length = 0;
  confirm.mockReset().mockResolvedValue(true);
  unregister = registerStepUpHandler(confirm);
  backendApi.defaults.adapter = async (config) => {
    sent.push(config);
    const reply = { statusText: '', headers: { 'content-type': 'application/json' }, config };
    if (sent.length === 1) {
      throw new AxiosError('403', 'ERR_BAD_REQUEST', config, null, {
        ...reply, status: 403, data: { error: { code: 'SECURITY.STEP_UP.REQUIRED' } },
      });
    }
    return { ...reply, status: 201, data: { success: true, data: { request_id: 'r' } } };
  };
});
afterEach(() => {
  unregister();
  backendApi.defaults.adapter = original;
});

it('AC-B the shared transport confirms the factor once and resends the same approval', async () => {
  const body = { request_id: 'r', reviewed_lines: 3, action: 'APPROVE', reason: 'Checked' };
  await sendAct('/finance/purchases/decisions', body, 'intent-1');
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(sent).toHaveLength(2);
  expect(sent[1].data).toBe(sent[0].data);
  expect(sent[1].headers['Idempotency-Key']).toBe('intent-1');
});
