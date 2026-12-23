import { webcrypto } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { ProvisioningStatusPanel } from '@/pages/platform/tenant-lifecycle/ProvisioningStatusPanel';
import { leaveEditor, mountGuarded, unloadPrevented } from './guard-test-helper';
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: true }) }));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ runWithStepUp: (_purpose: string, action: () => Promise<unknown>) => action() }),
}));
afterEach(() => { vi.unstubAllGlobals(); });
it('provisioning refusal and pending result stay guarded; only a committed snapshot releases', async () => {
  vi.stubGlobal('crypto', webcrypto);
  const receipt = { tenant_id: 'tenant-1', organization_ids: ['school-1'], state: 'COMMITTED', recovery_hint: null, owner_state: 'INVITED_NOT_ACCEPTED', owner_invitation_expires_at: null };
  api.post.mockRejectedValueOnce(new Error('Refused')).mockResolvedValueOnce({ data: { ...receipt, state: 'PENDING' } }).mockResolvedValueOnce({ data: receipt });
  mountGuarded(<ProvisioningStatusPanel />);
  expect(unloadPrevented()).toBe(false);
  for (const [label, value] of [['Owner work email', 'owner@example.test'], ['Country code', 'KE'], ['Institution type', 'secondary_school'], ['School name', 'Test school']]) {
    fireEvent.change(screen.getByLabelText(new RegExp(`^${label}`)), { target: { value } });
  }
  fireEvent.click(screen.getByRole('checkbox', { name: 'The owner has accepted the legal terms for this school.' }));
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
  await screen.findByRole('button', { name: 'Retry' });
  leaveEditor(); fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Stay on this page' })).not.toBeInTheDocument());
  expect(screen.getByLabelText(/^School name/)).toHaveValue('Test school');
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByText('Setup is not finished yet. You can safely try again; it will not create a second school.');
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await screen.findByText('Setup is confirmed. One school and a pending subscription exist.');
  expect(api.post.mock.calls[2]).toEqual(api.post.mock.calls[0]);
  await waitFor(() => expect(unloadPrevented()).toBe(false));
  leaveEditor(); expect(await screen.findByText('Destination')).toBeInTheDocument();
});
