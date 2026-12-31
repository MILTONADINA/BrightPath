import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PrincipalSessionRevokePanel } from '@/pages/admin/role-grants/PrincipalSessionRevokePanel';
import { leaveEditor, mountGuarded, unloadPrevented } from './guard-test-helper';
const api = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'self', tenant_id: 'tenant' } }) }));
vi.mock('@/pages/admin/role-grants/grants-api', () => ({
  fetchGrantCandidates: async () => ({ data: [{ id: 'person-1', display_name: 'Test colleague' }] }),
  grantError: () => 'Refused',
}));
beforeEach(() => { api.post.mockReset(); });
it('refusal keeps search and target, Stay preserves them, receipt releases the submitted snapshot', async () => {
  api.post.mockRejectedValueOnce(new Error('Refused')).mockResolvedValueOnce({ data: { count: 2 } });
  mountGuarded(<QueryClientProvider client={new QueryClient()}><PrincipalSessionRevokePanel school="school-1" /></QueryClientProvider>);
  await screen.findByRole('option', { name: 'Test colleague' });
  const search = screen.getByLabelText('Find a person to sign out');
  fireEvent.change(search, { target: { value: 'Test' } });
  await screen.findByRole('option', { name: 'Test colleague' });
  const person = screen.getByLabelText('Person to sign out');
  fireEvent.change(person, { target: { value: 'person-1' } });
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Sign out of all sessions' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm sign-out' }));
  await screen.findByText(/Sessions were not confirmed as ended/);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(search).toHaveValue('Test');
  expect(person).toHaveValue('person-1');
  leaveEditor();
  fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Stay on this page' })).not.toBeInTheDocument());
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Sign out of all sessions' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Confirm sign-out' }));
  await screen.findByText(/2 active sessions signed out/);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(api.post).toHaveBeenLastCalledWith('/security/sessions/person-1/revoke-all', undefined,
    { headers: { 'Idempotency-Key': expect.any(String) } });
  await waitFor(() => expect(unloadPrevented()).toBe(false));
  leaveEditor();
  expect(await screen.findByText('Destination')).toBeInTheDocument();
});
