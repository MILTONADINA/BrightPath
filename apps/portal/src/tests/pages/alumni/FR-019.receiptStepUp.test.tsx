import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import EnterReceiptPage from '@/pages/alumni/outcomes-receipts/EnterReceiptPage';
import { backendApi } from '@/lib/api/backend-api-client';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'person-a' }, getCurrentOrganizationId: () => 'school-a' }),
}));
vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()),
  isBffSessionMode: () => true,
}));
vi.mock('@/lib/api/auth/web-session', async (actual) => ({
  ...(await actual<typeof import('@/lib/api/auth/web-session')>()),
  currentCsrfToken: () => 'test-token-1',
}));

/** INV-AUTHZ-610 through the entry form: confirm once, resend the same intent. */
const posts: InternalAxiosRequestConfig[] = [];
const confirm = vi.fn<(purpose: string) => Promise<boolean>>();
const original = backendApi.defaults.adapter;
let unregister: () => void;

beforeEach(() => {
  posts.length = 0;
  confirm.mockReset().mockResolvedValue(true);
  unregister = registerStepUpHandler(confirm);
  backendApi.defaults.adapter = async (config) => {
    const reply = { statusText: '', headers: { 'content-type': 'application/json' }, config };
    const ok = (data: unknown) => ({ ...reply, status: 200, data: { success: true, data } });
    if (config.method === 'get') {
      const measures = config.url?.endsWith('/measures');
      return ok({
        data: measures ? [{ id: 'measure', name: 'Employed alumni' }] : [],
        next_cursor: null,
      });
    }
    posts.push(config);
    if (posts.length === 1) {
      throw new AxiosError('403', 'ERR_BAD_REQUEST', config, null, {
        ...reply,
        status: 403,
        data: { error: { code: 'SECURITY.STEP_UP.REQUIRED' } },
      });
    }
    return ok({});
  };
});

afterEach(() => {
  unregister();
  backendApi.defaults.adapter = original;
});

describe('FR-019 second factor through the entry form', () => {
  it('asks once and sends the same entry again with the same intent', async () => {
    const user = userEvent.setup();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <EnterReceiptPage />
      </QueryClientProvider>
    );
    await user.click(await screen.findByRole('combobox', { name: 'Governing measure' }));
    await user.click(await screen.findByRole('option', { name: 'Employed alumni' }));
    await user.click(screen.getByRole('button', { name: 'Enter from school records' }));
    await waitFor(() => expect(posts).toHaveLength(2));
    expect(confirm.mock.calls).toEqual([['SCHOOL_DUTY']]);
    expect(posts[1].data).toBe(posts[0].data);
    expect(posts[1].url).toBe('/alumni/outcomes/receipts');
    expect(posts[1].headers['Idempotency-Key']).toBe(JSON.parse(posts[0].data).intent_id);
    expect(posts[1].headers['Idempotency-Key']).toBe(posts[0].headers['Idempotency-Key']);
    expect(screen.queryByText('The action was not completed. Try again.')).not.toBeInTheDocument();
  });
});
