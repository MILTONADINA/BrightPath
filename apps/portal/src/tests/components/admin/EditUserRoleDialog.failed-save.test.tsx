/**
 * Edit User after a failed save (BM-218 R1, clause id needed). A failed answer
 * does not prove nothing was written, so the next save must be measured against
 * a new read. Real Users & Roles page, dialog and query defaults; transport fake
 * that writes the difference from `shown_roles`, as the server does.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
// The user directory reads through the other module name.
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/lib/web-session/step-up-broker', () => ({
  withStepUp: (_purpose: string, run: () => Promise<unknown>) => run(),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'me', tenant_id: 't1', full_name: 'Me Admin' },
    roles: [{ role: 'owner' }],
    hasRole: () => false,
    isLoading: false,
    getCurrentTenantId: () => 't1',
  }),
}));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

import UsersRoles from '@/pages/admin/UsersRoles';
import { queryClient as appQueryClient } from '@/lib/queryClient';

interface Body {
  roles: string[];
  shown_roles: string[];
}

let stored: Set<string>;
let rolesReadFails: boolean;

const answered = (status: number) =>
  Object.assign(new Error('request failed'), { response: { status, data: {} } });

/** An unconfirmed save locks Save until the dialog is opened again; a refusal does not. */
const FAILURES: Array<[string, Error, boolean]> = [
  ['a lost answer', new Error('Network Error'), true],
  ['a 500', answered(500), true],
  ['a refusal (409)', answered(409), false],
];

function write({ roles, shown_roles }: Body) {
  for (const role of roles) if (!shown_roles.includes(role)) stored.add(role);
  for (const role of shown_roles) if (!roles.includes(role)) stored.delete(role);
}

/** The next save is stored, then answers with an error. */
const storeThenFail = (error: Error, afterwards: () => void = () => {}) =>
  api.put.mockImplementationOnce((_url: string, body: Body) => {
    write(body);
    afterwards();
    return Promise.reject(error);
  });

const box = (role: string) => document.getElementById(`role-${role}`) as HTMLInputElement;
const save = () => screen.getByRole('button', { name: /^Sav/ });
const sent = (call: number) => api.put.mock.calls[call][1] as Body;

function mount() {
  const client = new QueryClient({ defaultOptions: appQueryClient.getDefaultOptions() });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <UsersRoles />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

async function openEdit() {
  fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
  await waitFor(() => expect(box('teacher')).not.toBeNull());
}

async function pressSave(call: number) {
  await waitFor(() => expect(save()).toBeEnabled());
  fireEvent.click(save());
  await waitFor(() => expect(api.put).toHaveBeenCalledTimes(call));
}

async function reopen() {
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await openEdit();
}

/** Ticks Librarian, saves, and waits for the read that the failure forces. */
async function failASaveThatAddsLibrarian(error: Error, afterwards?: () => void) {
  storeThenFail(error, afterwards);
  mount();
  await openEdit();
  fireEvent.click(box('librarian'));
  await pressSave(1);
}

beforeEach(() => {
  stored = new Set(['teacher']);
  rolesReadFails = false;
  api.put.mockReset().mockImplementation((_url: string, body: Body) => {
    write(body);
    return Promise.resolve({ data: {} });
  });
  api.get.mockReset().mockImplementation((url: string) => {
    if (url === '/users/profiles-with-roles/page') {
      // The list stays as first read: the dialog must not rely on it after a failure.
      return Promise.resolve({
        data: {
          items: [
            {
              id: 'u2',
              full_name: 'Ada Teacher',
              email: 'ada@school.example',
              roles: [{ role: 'teacher' }],
            },
          ],
          pageInfo: { hasMore: false, nextCursor: null, total: 1 },
        },
      });
    }
    if (rolesReadFails) return Promise.reject(new Error('Network Error'));
    return Promise.resolve({ data: [...stored].map((role) => ({ role })) });
  });
});

describe('Edit User after a failed save', () => {
  it.each(FAILURES)('R1a: after %s, unticking the added role removes it', async (...failure) => {
    const [, error, locks] = failure;
    await failASaveThatAddsLibrarian(error);
    await waitFor(() => expect(api.get).toHaveBeenCalledWith('/user-roles/u2'));
    await waitFor(() => expect(box('librarian')).toBeEnabled());
    if (locks) {
      expect(save()).toBeDisabled();
      await reopen();
      await waitFor(() => expect(box('librarian').checked).toBe(true));
      await waitFor(() => expect(box('librarian')).toBeEnabled());
    }

    fireEvent.click(box('librarian'));
    await pressSave(2);

    expect(sent(1).roles).toEqual(['teacher']);
    expect(sent(1).shown_roles).toEqual(['teacher', 'librarian']);
    await waitFor(() => expect([...stored]).toEqual(['teacher']));
  });

  it('R1b: a role removed elsewhere meanwhile is not written back', async () => {
    await failASaveThatAddsLibrarian(answered(409), () => stored.delete('teacher'));
    await waitFor(() => expect(box('teacher').checked).toBe(false));
    expect(box('librarian').checked).toBe(true);

    await pressSave(2);

    expect(sent(1).roles).toEqual(['librarian']);
    await waitFor(() => expect([...stored]).toEqual(['librarian']));
  });

  it('R1c: a failed read locks the save and offers a retry', async () => {
    await failASaveThatAddsLibrarian(answered(409), () => {
      rolesReadFails = true;
    });

    // The app's query defaults retry a lost read three times before it is shown.
    expect(
      await screen.findByText('Could not load. Try again.', {}, { timeout: 12_000 })
    ).toBeInTheDocument();
    expect(save()).toBeDisabled();
    expect(box('teacher')).toBeDisabled();

    rolesReadFails = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(save()).toBeEnabled());
    expect(screen.queryByText('Could not load. Try again.')).toBeNull();
  }, 20_000);

  it('R1d: a reopen after a failed save reads the roles again', async () => {
    await failASaveThatAddsLibrarian(answered(500));
    await waitFor(() => expect(box('librarian')).toBeEnabled());
    await reopen();

    await waitFor(() => expect(box('librarian').checked).toBe(true));
    await waitFor(() => expect(box('librarian')).toBeEnabled());
    fireEvent.click(box('librarian'));
    await pressSave(2);
    await waitFor(() => expect([...stored]).toEqual(['teacher']));
  });
});
