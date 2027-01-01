/**
 * Feature 41 FR-009e: a lapsed 15-minute factor brings the confirmation back;
 * neither "confirmed" nor "denied" stays latched.
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ backendApi: { post: vi.fn(), get: vi.fn() } }));
const factor = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/lib/backend-api', () => api);
vi.mock('@/lib/web-session/session-mode', () => ({ isBffSessionMode: () => true }));
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => ({ requestStepUp: factor.request }) }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isLoading: false, getCurrentTenantId: () => 'tenant-1' }),
}));

import TenantClaimsPage from '../TenantClaimsPage';

const refusal = (code: string) => ({ response: { status: 403, data: { error: { code } } } });
const confirm = () => userEvent.click(screen.getByRole('button', { name: 'Confirm identity' }));

describe('owner step-up lapse', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    factor.request.mockResolvedValue(true);
    api.backendApi.get.mockResolvedValue({ data: { items: [], next_cursor: null } });
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('asks again when a read is refused, then loads', async () => {
    api.backendApi.get.mockRejectedValueOnce(refusal('LIFECYCLE.OPERATION.NOT_GRANTED'));
    render(<TenantClaimsPage />);
    await confirm();
    await screen.findByRole('button', { name: 'Confirm identity' });
    expect(screen.getByText(/has expired/)).toBeTruthy();
    await confirm();
    expect(await screen.findByRole('textbox', { name: 'Organization address' })).toBeTruthy();
  });

  it('asks again when an act is refused, with no denied latch', async () => {
    api.backendApi.post.mockRejectedValue(refusal('LIFECYCLE.STEP_UP.REQUIRED'));
    render(<TenantClaimsPage />);
    await confirm();
    await userEvent.type(await screen.findByRole('textbox', { name: 'Organization address' }), 'hillside');
    await userEvent.click(screen.getByRole('button', { name: 'Reserve' }));
    await screen.findByRole('button', { name: 'Confirm identity' });
    await confirm();
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Organization address' })).toBeTruthy());
  });
});
