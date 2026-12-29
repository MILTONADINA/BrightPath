/**
 * INV-VERIFY-191: "a 5xx after a save shown as 'Something went wrong'" falsifies
 * the clause. A screen that states the unknown outcome itself opts out of the
 * shared client's 5xx toast for that one request. Real client, fake adapter.
 */
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const toasts = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('sonner', () => ({ toast: toasts }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

import { backendApi } from '@/lib/api/backend-api-client';

const serverError = (config: InternalAxiosRequestConfig) =>
  Promise.reject(
    new AxiosError('failed', 'ERR_BAD_RESPONSE', config, undefined, {
      status: 500,
      statusText: 'Internal Server Error',
      data: {},
      headers: {},
      config,
    }),
  );

describe('5xx toast opt-out', () => {
  beforeEach(() => toasts.error.mockReset());

  it('shows no generic toast for a request whose screen states the outcome', async () => {
    await expect(
      backendApi.get('/probe', { adapter: serverError, ownOutcomeNotice: true }),
    ).rejects.toMatchObject({ response: { status: 500 } });
    expect(toasts.error).not.toHaveBeenCalled();
  });

  it('keeps the generic toast for every other request', async () => {
    await expect(backendApi.get('/probe', { adapter: serverError })).rejects.toMatchObject({
      response: { status: 500 },
    });
    expect(toasts.error).toHaveBeenCalledWith('Something went wrong. Our team has been notified.');
  });
});
