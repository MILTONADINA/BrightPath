import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import IdentityInvitationsPage from '@/pages/identity/IdentityInvitationsPage';
import { mountGuarded, unloadPrevented } from './guard-test-helper';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({
  profile: { organization_id: 'school-1', school_id: null }, grantSchools: [],
  getCurrentTenantId: () => 'tenant-1', isLoading: false, refreshUserData: vi.fn(),
}) }));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { code: 'en', timezone: 'Africa/Nairobi' } }) }));
const issued = { id: 'inv-1', state: 'pending', version: 1, expires_at: '2026-12-24T10:00:00Z', link_shown: false };

beforeEach(() => api.post.mockReset());
function show() {
  const client = new QueryClient();
  return mountGuarded(<QueryClientProvider client={client}><IdentityInvitationsPage /></QueryClientProvider>);
}
function send() {
  fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: 'staff@example.test' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
}

describe('invitation receipt handoff', () => {
  it('sends the exact fields and releases the guard only after the server receipt', async () => {
    api.post.mockResolvedValue({ data: issued });
    show();
    send();
    expect(unloadPrevented()).toBe(true);
    await screen.findByTestId('identity-invite-issued');
    await waitFor(() => expect(unloadPrevented()).toBe(false));
    expect(api.post).toHaveBeenCalledWith('/identity/invitations', {
      intent_id: expect.any(String), organization_id: 'school-1',
      contact_email: 'staff@example.test', capability_ceiling_ref: 'ceiling:teacher',
    }, { headers: expect.objectContaining({ 'Idempotency-Key': expect.any(String) }) });
    const [, body, config] = api.post.mock.calls[0];
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('keeps a refused send dirty and retry uses the same transport intent after a lost answer', async () => {
    api.post.mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce({ data: issued });
    show();
    send();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send invitation' })).toBeEnabled());
    expect(unloadPrevented()).toBe(true);
    expect(screen.getByLabelText(/Email address/)).toHaveValue('staff@example.test');
    fireEvent.click(screen.getByRole('button', { name: 'Send invitation' }));
    await screen.findByTestId('identity-invite-issued');
    await waitFor(() => expect(unloadPrevented()).toBe(false));
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.post.mock.calls[1][1]).toEqual(api.post.mock.calls[0][1]);
  });
});
