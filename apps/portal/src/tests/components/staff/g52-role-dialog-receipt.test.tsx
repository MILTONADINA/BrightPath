/**
 * G5.2 / INV-VERIFY-191: the two dialogs that replace a user's role set
 * (PUT /user-roles/:id and /user-roles/:id/account). A role change whose answer
 * is lost, or answered 408 or 5xx, may already have been applied, so neither
 * dialog may report it as refused. Real dialogs and classifier; transport stub.
 *
 * The stub hides the shared client's own 5xx toast; its opt-out is proven with
 * the real client in tests/lib/api/backend-api-client.own-outcome-notice.test.ts.
 * Neither dialog sends an Idempotency-Key.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/lib/web-session/step-up-broker', () => ({
  withStepUp: (_purpose: string, run: () => Promise<unknown>) => run(),
}));
vi.mock('sonner', () => ({ toast: toasts }));
const actor = vi.hoisted(() => ({ tenantId: 'tenant-1' as string | null }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'actor-1' },
    profile: { id: 'actor-1', tenant_id: actor.tenantId, school_id: 'school-1' },
    roles: [{ role: 'owner' }],
    isLoading: false,
  }),
}));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

import { EditUserRoleDialog } from '@/components/admin/EditUserRoleDialog';
import { ManageRolesDialog } from '@/components/staff/ManageRolesDialog';

const SCHOOL = '11111111-1111-4111-8111-111111111111';
const USER = {
  id: 'user-1',
  organization_id: SCHOOL,
  full_name: 'Jane Teacher',
  email: 'jane@example.org',
  phone: '+254712345678',
  user_roles: [{ role: 'teacher' }],
};

const answered = (status: number, data: unknown = {}) =>
  Object.assign(new Error('request failed'), { response: { status, data } });

const UNKNOWN: Array<[string, Error]> = [
  ['lost answer', new Error('Network Error')],
  ['408', answered(408)],
  ['500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
  ['502', answered(502)],
  ['503', answered(503)],
  ['504', answered(504)],
];

const UNCONFIRMED = /could not confirm whether the roles were changed/i;

function mount(dialog: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={client}>{dialog}</QueryClientProvider>);
}

const onOpenChange = vi.fn();

async function saveFromManageRoles() {
  mount(
    <ManageRolesDialog open onOpenChange={onOpenChange} userId="user-1" organizationId={SCHOOL} />
  );
  // Selected by id: the dialog's label is not the checkbox's accessible name.
  await waitFor(() => expect(document.getElementById('role-teacher')).not.toBeNull());
  fireEvent.click(document.getElementById('role-teacher') as HTMLElement);
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
}

function saveFromEditUser() {
  mount(<EditUserRoleDialog open onOpenChange={onOpenChange} user={USER} />);
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
}

beforeEach(() => {
  api.get.mockReset().mockResolvedValue({ data: [{ role: 'teacher', organization_id: SCHOOL }] });
  api.put.mockReset();
  toasts.success.mockReset();
  toasts.error.mockReset();
  onOpenChange.mockReset();
  actor.tenantId = 'tenant-1';
});

describe('role replacement receipt', () => {
  it.each(UNKNOWN)(
    'G5.2 BP-GRANT-REVOKE-001 manage roles: %s is unconfirmed, never a refusal, and the roles are read again',
    async (_label, error) => {
      api.put.mockRejectedValueOnce(error).mockResolvedValueOnce({ data: {} });
      await saveFromManageRoles();
      expect(await screen.findByText(UNCONFIRMED)).toBeInTheDocument();
      expect(screen.getByText(UNCONFIRMED).closest('[role="alert"]')).not.toBeNull();
      expect(toasts.error).not.toHaveBeenCalled();
      expect(toasts.success).not.toHaveBeenCalled();
      expect(onOpenChange).not.toHaveBeenCalled();
      await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
      await waitFor(() => expect(toasts.success).toHaveBeenCalledTimes(1));
      expect(api.put.mock.calls[1]).toEqual(api.put.mock.calls[0]);
    }
  );

  it.each(UNKNOWN)(
    'G5.2 BP-GRANT-ISSUE-001 edit user: %s is unconfirmed, never a refusal, and the dialog stays open',
    async (_label, error) => {
      api.put.mockRejectedValueOnce(error);
      saveFromEditUser();
      expect(await screen.findByText(UNCONFIRMED)).toBeInTheDocument();
      expect(screen.getByText(UNCONFIRMED).closest('[role="alert"]')).not.toBeNull();
      expect(toasts.error).not.toHaveBeenCalled();
      expect(toasts.success).not.toHaveBeenCalled();
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(api.put).toHaveBeenCalledTimes(1);
    }
  );

  it('G5.2 BP-GRANT-REVOKE-001 manage roles: a coded 409 is a refusal, not an unconfirmed save', async () => {
    api.put.mockRejectedValueOnce(answered(409, { error: { code: 'CONFLICT' } }));
    await saveFromManageRoles();
    await waitFor(() => expect(toasts.error).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(UNCONFIRMED)).not.toBeInTheDocument();
    expect(toasts.success).not.toHaveBeenCalled();
  });

  it('G5.2 BP-GRANT-ISSUE-001 edit user: a save that was never sent is not called unconfirmed', async () => {
    actor.tenantId = null;
    saveFromEditUser();
    await waitFor(() => expect(toasts.error).toHaveBeenCalledWith('Required information missing'));
    expect(api.put).not.toHaveBeenCalled();
    expect(screen.queryByText(UNCONFIRMED)).not.toBeInTheDocument();
  });

  it('G5.2 BP-GRANT-ISSUE-001 both dialogs tell the client they show their own unknown outcome', async () => {
    api.put.mockRejectedValue(answered(500));
    saveFromEditUser();
    await screen.findByText(UNCONFIRMED);
    expect(api.put.mock.calls[0][2]).toEqual({ ownOutcomeNotice: true });
    cleanup();
    await saveFromManageRoles();
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2));
    expect(api.put.mock.calls[1][2]).toEqual({ ownOutcomeNotice: true });
  });

  it('G5.2 BP-GRANT-ISSUE-001 edit user: a coded 403 is a refusal, not an unconfirmed save', async () => {
    api.put.mockRejectedValueOnce(answered(403, { error: { code: 'ACCESS.AUTHORITY.DENIED' } }));
    saveFromEditUser();
    await waitFor(() => expect(toasts.error).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(UNCONFIRMED)).not.toBeInTheDocument();
    expect(toasts.success).not.toHaveBeenCalled();
  });
});
