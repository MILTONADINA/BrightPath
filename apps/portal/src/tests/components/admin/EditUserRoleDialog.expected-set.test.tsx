/**
 * BM-064: Edit User replaces a role set too, so it sends the set it loaded: the
 * one the server answers for the school it writes, not the directory row, which
 * mixes every school's roles.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    roles: [{ role: 'owner' }],
    hasRole: () => false,
  }),
}));

vi.mock('@/hooks/useAdmin', () => ({
  useTenantUsers: () => ({
    data: [{ id: 'user1', full_name: 'Jane Teacher', email: 'jane@school.com', roles: [] }],
    isLoading: false,
    isError: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), put: vi.fn() } }));

import { EditUserRoleDialog } from '@/components/admin/EditUserRoleDialog';
import UsersRoles from '@/pages/admin/UsersRoles';
import { backendApi } from '@/lib/backend-api';

type Row = { role: string; organization_id: string | null };
let rows: Row[] = [];

const user = {
  id: 'user1',
  full_name: 'Jane Teacher',
  email: 'jane@school.com',
  phone: '+254712345678',
  user_roles: [{ role: 'teacher' }, { role: 'librarian' }],
};

const stale = () =>
  Object.assign(new Error('Request failed with status code 409'), {
    response: { status: 409, data: { error: { code: 'SYNC.CONFLICT' } } },
  });

function open() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EditUserRoleDialog open onOpenChange={vi.fn()} user={user} />
    </QueryClientProvider>
  );
}

const save = () => screen.getByRole('button', { name: 'Save Changes' });
const box = (name: string) => screen.getByRole('checkbox', { name });
const ready = () => waitFor(() => expect(save()).toBeEnabled());

describe('EditUserRoleDialog and the set it replaces (BM-064)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rows = [
      { role: 'teacher', organization_id: null },
      { role: 'librarian', organization_id: 'school-b' },
    ];
    vi.mocked(backendApi.get)
      .mockReset()
      .mockImplementation(() => Promise.resolve({ data: rows }));
    vi.mocked(backendApi.put).mockReset().mockResolvedValue({ data: {} });
  });

  it('is reached from Edit on the Users & Roles screen', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <UsersRoles />
        </MemoryRouter>
      </QueryClientProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    await ready();
    fireEvent.click(box('Administrator / Secretary'));
    fireEvent.click(save());

    await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(1));
    expect(vi.mocked(backendApi.put).mock.calls[0][1]).toMatchObject({
      roles: ['teacher', 'admin'],
      expected_roles: ['teacher'],
    });
  });

  it('sends the tenant-wide set it read, not the mix of every school', async () => {
    open();
    await ready();
    fireEvent.click(save());

    await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(1));
    expect(backendApi.get).toHaveBeenCalledWith('/user-roles/user1');
    expect(backendApi.put).toHaveBeenCalledWith('/user-roles/user1/account', {
      full_name: 'Jane Teacher',
      email: 'jane@school.com',
      phone: '+254712345678',
      roles: ['teacher'],
      expected_roles: ['teacher'],
    });
  });

  it('writes the one school a person holds roles in', async () => {
    rows = [{ role: 'librarian', organization_id: 'school-b' }];
    open();
    await ready();
    fireEvent.click(save());

    await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(1));
    expect(vi.mocked(backendApi.put).mock.calls[0][1]).toMatchObject({
      roles: ['librarian'],
      expected_roles: ['librarian'],
      organization_id: 'school-b',
    });
  });

  it('keeps Save disabled and says so when the roles cannot be read', async () => {
    vi.mocked(backendApi.get).mockRejectedValue(new Error('offline'));
    open();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(save()).toBeDisabled();
    vi.mocked(backendApi.get).mockImplementation(() => Promise.resolve({ data: rows }));
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await ready();
  });

  it('on 409 reads again, shows what changed and does not send again by itself', async () => {
    open();
    await ready();
    fireEvent.click(box('Examination Officer'));
    vi.mocked(backendApi.put).mockImplementationOnce(() => {
      rows = [{ role: 'admin', organization_id: null }];
      return Promise.reject(stale());
    });
    fireEvent.click(save());

    const notice = await screen.findByRole('alert');
    await waitFor(() => expect(notice).toHaveTextContent('Added: Administrator / Secretary.'));
    expect(notice).toHaveTextContent('Nothing was saved');
    expect(notice).toHaveTextContent('Removed: Subject Teacher.');
    expect(box('Administrator / Secretary')).toBeChecked();
    expect(box('Subject Teacher')).not.toBeChecked();
    expect(box('Examination Officer')).not.toBeChecked();
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(backendApi.put).toHaveBeenCalledTimes(1);

    await ready();
    fireEvent.click(save());
    await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(2));
    expect(vi.mocked(backendApi.put).mock.calls[1][1]).toMatchObject({
      roles: ['admin'],
      expected_roles: ['admin'],
    });
  });
});
