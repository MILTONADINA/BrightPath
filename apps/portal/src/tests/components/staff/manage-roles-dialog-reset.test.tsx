/**
 * Manage roles dialog (BP-GRANT-ISSUE-001 / BP-GRANT-REVOKE-001,
 * INV-VERIFY-191). F1: ticks never carry from one person to another or from a
 * closed dialog. F2: a refused or unconfirmed change never shows as done.
 * Real StaffTable, dialog and classifier; transport stub. The PUT replaces the
 * whole role set, so a carried tick writes one person's roles to another.
 *
 * Not covered: a dialog closed while its save is still pending.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const SCHOOL = '11111111-1111-4111-8111-111111111111';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/lib/web-session/step-up-broker', () => ({
  withStepUp: (_purpose: string, run: () => Promise<unknown>) => run(),
}));
vi.mock('sonner', () => ({ toast: toasts }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ isLoading: false }) }));
const viewport = vi.hoisted(() => ({ isMobile: false }));
vi.mock('@/hooks/useMobile', () => ({ useIsMobile: () => viewport.isMobile }));
vi.mock('@/hooks/queries/useStaff', () => ({
  useAllStaff: () => ({
    isLoading: false,
    error: null,
    data: [
      ['a', 'Amina Otieno'],
      ['b', 'Brian Mwangi'],
    ].map(([key, name]) => ({
      id: `staff-${key}`,
      user_id: `user-${key}`,
      organization_id: '11111111-1111-4111-8111-111111111111',
      profiles: { full_name: name },
      designation: 'teacher',
      employment_status: 'active',
    })),
  }),
}));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

import { ManageRolesDialog } from '@/components/staff/ManageRolesDialog';
import { StaffTable } from '@/components/staff/StaffTable';

const stored: Record<string, string> = { 'user-a': 'teacher', 'user-b': 'bursar' };

const answered = (status: number) =>
  Object.assign(new Error('request failed'), { response: { status, data: {} } });

const FAILURES: Array<[string, Error]> = [
  ['a refused (409) save', answered(409)],
  ['a lost answer', new Error('Network Error')],
  ['a 500', answered(500)],
];

const box = (role: string) => document.getElementById(`role-${role}`) as HTMLInputElement;
const save = () => screen.getByRole('button', { name: 'Save Changes' });

function mount(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrap = (node: ReactElement) => (
    <QueryClientProvider client={client}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>
  );
  const view = render(wrap(ui));
  return { rerender: (node: ReactElement) => view.rerender(wrap(node)) };
}

async function openFor(name: string) {
  fireEvent.click(screen.getByRole('button', { name: `Manage roles for ${name}` }));
  await waitFor(() => expect(box('teacher')).not.toBeNull());
}

async function pressEscape() {
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

beforeEach(() => {
  api.get.mockReset().mockImplementation((url: string) =>
    Promise.resolve({
      data: [{ role: stored[url.replace('/user-roles/', '')], organization_id: SCHOOL }],
    })
  );
  api.put.mockReset();
  toasts.success.mockReset();
  toasts.error.mockReset();
  viewport.isMobile = false;
});

describe('Manage roles dialog: ticks belong to one person and one opening', () => {
  it('BP-GRANT-ISSUE-001 F1: ticks left by Escape are not shown or saved for the next person', async () => {
    mount(<StaffTable searchQuery="" roleFilter="all" />);
    await openFor('Amina Otieno');
    await waitFor(() => expect(box('teacher').checked).toBe(true));
    fireEvent.click(box('admin'));
    expect(save()).toBeEnabled();
    await pressEscape();

    await openFor('Brian Mwangi');

    await waitFor(() => expect(box('bursar').checked).toBe(true));
    expect(box('teacher').checked).toBe(false);
    expect(box('admin').checked).toBe(false);
    expect(save()).toBeDisabled();
    expect(api.put).not.toHaveBeenCalled();
  });

  it('BP-GRANT-ISSUE-001 F1: ticks are dropped when the person changes under an open dialog', async () => {
    const dialog = (userId: string) => (
      <ManageRolesDialog open onOpenChange={vi.fn()} userId={userId} organizationId={SCHOOL} />
    );
    const view = mount(dialog('user-a'));
    await waitFor(() => expect(box('teacher')?.checked).toBe(true));
    fireEvent.click(box('admin'));

    view.rerender(dialog('user-b'));

    await waitFor(() => expect(box('bursar')?.checked).toBe(true));
    expect(box('admin').checked).toBe(false);
    expect(save()).toBeDisabled();
  });

  it.each(FAILURES)(
    'BP-GRANT-REVOKE-001 F2: after %s the open dialog states the roles on record',
    async (_label, error) => {
      api.put.mockRejectedValueOnce(error);
      mount(<StaffTable searchQuery="" roleFilter="all" />);
      await openFor('Amina Otieno');
      await waitFor(() => expect(box('teacher').checked).toBe(true));
      fireEvent.click(box('teacher'));
      fireEvent.click(save());

      expect(
        await screen.findByText(/roles on record now: Subject Teacher\./i)
      ).toBeInTheDocument();
      expect(toasts.success).not.toHaveBeenCalled();
    }
  );

  it.each(FAILURES)(
    'BP-GRANT-REVOKE-001 F2: after %s, close and reopen shows the stored roles, not the request',
    async (_label, error) => {
      api.put.mockRejectedValueOnce(error);
      mount(<StaffTable searchQuery="" roleFilter="all" />);
      await openFor('Amina Otieno');
      await waitFor(() => expect(box('teacher').checked).toBe(true));
      fireEvent.click(box('teacher'));
      fireEvent.click(save());
      await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(save()).toHaveTextContent('Save Changes'));
      await pressEscape();

      await openFor('Amina Otieno');

      await waitFor(() => expect(box('teacher').checked).toBe(true));
      expect(save()).toBeDisabled();
      expect(screen.queryByText(/roles on record now/i)).toBeNull();
      expect(toasts.success).not.toHaveBeenCalled();
    }
  );
});

describe('Manage roles has a way in on a phone', () => {
  it('BP-GRANT-ISSUE-001: the staff card opens the same dialog', async () => {
    viewport.isMobile = true;
    mount(<StaffTable searchQuery="" roleFilter="all" />);
    fireEvent.click(screen.getAllByRole('button', { name: /roles/i })[0]);
    await waitFor(() => expect(box('teacher')).not.toBeNull());
    expect(box('teacher').checked).toBe(true);
  });
});
