/**
 * BM-064: Manage roles sends the role set it loaded, and when the server
 * answers that the set has changed, it reads again, says what changed and
 * sends nothing by itself.
 *
 * Runs the real StaffTable, dialog and checkboxes. The fake server applies the
 * backend's rule (user-role-set-expectation.helper.ts).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/** The roles the server holds now, by user id. */
const stored = vi.hoisted(() => new Map<string, string[]>());

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [] }),
}));

vi.mock('@/hooks/useMobile', () => ({ useIsMobile: () => false }));

vi.mock('@/hooks/queries/useStaff', () => {
  const data = [
    {
      id: 'staff-a',
      user_id: 'user-a',
      organization_id: 'org-a',
      profiles: { full_name: 'Person A' },
      designation: 'teacher',
      employment_status: 'active',
    },
  ];
  return { useAllStaff: () => ({ data, isLoading: false, error: null }) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), put: vi.fn() } }));

import { StaffTable } from '@/components/staff/StaffTable';
import { backendApi } from '@/lib/backend-api';
import { queryClient as appQueryClient } from '@/lib/queryClient';
import { toast } from 'sonner';

const TEACHER = 'Subject Teacher';
const ADMIN = 'Administrator / Secretary';
const HOD = 'Head of Department';
const EXAMS = 'Examination Officer';

const same = (a: string[], b: string[]) => [...a].sort().join() === [...b].sort().join();

/** PUT as the backend answers it: 409 unless the stored set is the expected or the asked one. */
function put(_path: string, body?: unknown) {
  const { roles, expected_roles } = body as { roles: string[]; expected_roles: string[] };
  const current = stored.get('user-a') ?? [];
  if (!same(current, expected_roles) && !same(current, roles)) {
    return Promise.reject(
      Object.assign(new Error('Request failed with status code 409'), {
        response: { status: 409, data: { error: { code: 'SYNC.CONFLICT' } } },
      })
    );
  }
  stored.set('user-a', roles);
  return Promise.resolve({ data: {} });
}

const get = () =>
  Promise.resolve({
    data: (stored.get('user-a') ?? []).map((role) => ({ role, organization_id: 'org-a' })),
  });

async function open() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: appQueryClient.getDefaultOptions() })}
    >
      <MemoryRouter>
        <StaffTable searchQuery="" roleFilter="all" />
      </MemoryRouter>
    </QueryClientProvider>
  );
  await reopen();
}

async function reopen() {
  fireEvent.click(await screen.findByRole('button', { name: 'Manage roles for Person A' }));
}

const save = () => screen.getByRole('button', { name: 'Save Changes' });

describe('ManageRolesDialog and a role set changed elsewhere (BM-064)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stored.clear();
    stored.set('user-a', ['teacher']);
    vi.mocked(backendApi.get).mockReset().mockImplementation(get);
    vi.mocked(backendApi.put).mockReset().mockImplementation(put);
  });

  it('sends the set it loaded with the set it asks for', async () => {
    await open();
    await waitFor(() => expect(screen.getByLabelText(TEACHER)).toBeChecked());
    fireEvent.click(screen.getByLabelText(ADMIN));
    fireEvent.click(save());

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(backendApi.put).toHaveBeenCalledWith('/user-roles/user-a', {
      roles: ['teacher', 'admin'],
      expected_roles: ['teacher'],
      organization_id: 'org-a',
    });
  });

  it('on 409 reads again, shows what changed and does not send again by itself', async () => {
    await open();
    await waitFor(() => expect(screen.getByLabelText(TEACHER)).toBeChecked());
    fireEvent.click(screen.getByLabelText(EXAMS));
    stored.set('user-a', ['hod']);
    fireEvent.click(save());

    const notice = await screen.findByRole('alert');
    await waitFor(() => expect(notice).toHaveTextContent(`Added: ${HOD}.`));
    expect(notice).toHaveTextContent('Nothing was saved');
    expect(notice).toHaveTextContent(`Removed: ${TEACHER}.`);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText(HOD)).toBeChecked();
    expect(screen.getByLabelText(TEACHER)).not.toBeChecked();
    expect(screen.getByLabelText(EXAMS)).not.toBeChecked();
    expect(save()).toBeDisabled();
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(backendApi.put).toHaveBeenCalledTimes(1);
    expect(stored.get('user-a')).toEqual(['hod']);

    // The person decides again, on the set now shown.
    fireEvent.click(screen.getByLabelText(EXAMS));
    fireEvent.click(save());
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(backendApi.put).toHaveBeenLastCalledWith('/user-roles/user-a', {
      roles: ['hod', 'exam_officer'],
      expected_roles: ['hod'],
      organization_id: 'org-a',
    });
  });

  it('says nothing was saved when the refusal arrives after the dialog closed', async () => {
    let answer: () => void = () => undefined;
    vi.mocked(backendApi.put).mockImplementationOnce(
      (path: string, body?: unknown) =>
        new Promise((resolve, reject) => {
          answer = () => void put(path, body).then(resolve, reject);
        })
    );
    await open();
    await waitFor(() => expect(screen.getByLabelText(TEACHER)).toBeChecked());
    fireEvent.click(screen.getByLabelText(ADMIN));
    fireEvent.click(save());
    await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(1));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

    stored.set('user-a', ['hod']);
    await act(async () => answer());

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(expect.stringContaining('Nothing was saved'))
    );
    await reopen();
    await waitFor(() => expect(screen.getByLabelText(HOD)).toBeChecked());
    expect(screen.getByLabelText(ADMIN)).not.toBeChecked();
    expect(backendApi.put).toHaveBeenCalledTimes(1);
  });
});
