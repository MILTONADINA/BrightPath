/**
 * BM-048: the Manage roles dialog never saves a role set read before the last
 * write, because a save replaces the person's whole set.
 *
 * Runs the real StaffTable, dialog and checkboxes on the app client's query
 * defaults (refetchOnMount: false), which is where a reopened dialog reuses its
 * cached copy.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';

/** The roles the server holds now, by user id. */
const stored = vi.hoisted(() => new Map<string, string[]>());

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [] }),
}));

vi.mock('@/hooks/useMobile', () => ({ useIsMobile: () => false }));

vi.mock('@/hooks/queries/useStaff', () => {
  const member = (key: string, name: string) => ({
    id: `staff-${key}`,
    user_id: `user-${key}`,
    organization_id: `org-${key}`,
    profiles: { full_name: name },
    designation: 'teacher',
    employment_status: 'active',
  });
  const data = [member('a', 'Person A'), member('b', 'Person B')];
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

const userOf = (path: string) => path.split('/').pop() as string;
const rows = (userId: string) =>
  (stored.get(userId) ?? []).map((role) => ({
    role,
    organization_id: userId.replace('user', 'org'),
  }));
const write = (path: string, body: unknown) => {
  stored.set(userOf(path), (body as { roles: string[] }).roles);
  return { data: {} };
};
const readsOfA = () =>
  vi.mocked(backendApi.get).mock.calls.filter(([path]) => path === '/user-roles/user-a');

/** Holds the next PUT open; the returned function lets the server apply it. */
function holdNextSave() {
  let answer: () => void = () => {
    throw new Error('no save was sent');
  };
  vi.mocked(backendApi.put).mockImplementationOnce(
    (path: string, body?: unknown) =>
      new Promise((resolve) => {
        answer = () => resolve(write(path, body));
      })
  );
  return () => answer();
}

/** As holdNextSave, but the server applies the write and the answer is then lost. */
function holdNextSaveThatLosesItsAnswer() {
  let answer: () => void = () => {
    throw new Error('no save was sent');
  };
  vi.mocked(backendApi.put).mockImplementationOnce(
    (path: string, body?: unknown) =>
      new Promise((_resolve, reject) => {
        answer = () => {
          write(path, body);
          reject(new Error('Network Error'));
        };
      })
  );
  return () => answer();
}

/** Holds the next GET open; it answers with what was stored when it was asked. */
function holdNextRead() {
  let answer: () => void = () => {
    throw new Error('no read was sent');
  };
  vi.mocked(backendApi.get).mockImplementationOnce((path: string) => {
    const data = rows(userOf(path));
    return new Promise((resolve) => {
      answer = () => resolve({ data });
    });
  });
  return () => answer();
}

function renderTable() {
  const client = new QueryClient({ defaultOptions: appQueryClient.getDefaultOptions() });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <StaffTable searchQuery="" roleFilter="all" />
      </MemoryRouter>
    </QueryClientProvider>
  );
  return client;
}

async function openFor(name: string) {
  fireEvent.click(await screen.findByRole('button', { name: `Manage roles for ${name}` }));
}

async function closeWithEscape() {
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

const save = () => screen.getByRole('button', { name: 'Save Changes' });

/** A holds teacher. Untick it, tick admin, and press Save with the PUT held. */
async function removeTeacherFromAWithTheSaveHeld(hold = holdNextSave) {
  await openFor('Person A');
  await waitFor(() => expect(screen.getByLabelText(TEACHER)).toBeChecked());
  fireEvent.click(screen.getByLabelText(TEACHER));
  fireEvent.click(screen.getByLabelText(ADMIN));
  const answerSave = hold();
  fireEvent.click(save());
  await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(1));
  return answerSave;
}

describe('ManageRolesDialog never saves a stale role set (BM-048)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stored.clear();
    stored.set('user-a', ['teacher']);
    stored.set('user-b', ['hod']);
    // Reset, not clear: an unanswered one-off hold must not leak into the next test.
    vi.mocked(backendApi.get)
      .mockReset()
      .mockImplementation((path: string) => Promise.resolve({ data: rows(userOf(path)) }));
    vi.mocked(backendApi.put)
      .mockReset()
      .mockImplementation((path: string, body?: unknown) => Promise.resolve(write(path, body)));
  });

  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('shows the saved roles after a late save, and builds the next save on them', async () => {
    renderTable();
    const answerSave = await removeTeacherFromAWithTheSaveHeld();
    await closeWithEscape();
    await act(async () => answerSave());
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    await openFor('Person B');
    await waitFor(() => expect(screen.getByLabelText(HOD)).toBeChecked());
    await closeWithEscape();
    await openFor('Person A');

    await waitFor(() => expect(screen.getByLabelText(ADMIN)).toBeChecked());
    expect(screen.getByLabelText(TEACHER)).not.toBeChecked();
    expect(readsOfA()).toHaveLength(2);

    await waitFor(() => expect(screen.getByLabelText(EXAMS)).toBeEnabled());
    fireEvent.click(screen.getByLabelText(EXAMS));
    fireEvent.click(save());
    await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(2));
    expect(backendApi.put).toHaveBeenLastCalledWith('/user-roles/user-a', {
      roles: ['admin', 'exam_officer'],
      organization_id: 'org-a',
    }, { ownOutcomeNotice: true });
  });

  it('locks the boxes and Save on a reopen until the fresh roles arrive', async () => {
    renderTable();
    await openFor('Person A');
    await waitFor(() => expect(screen.getByLabelText(TEACHER)).toBeChecked());
    await closeWithEscape();

    stored.set('user-a', ['admin']);
    const answerRead = holdNextRead();
    await openFor('Person A');

    await waitFor(() => expect(screen.getByLabelText(EXAMS)).toBeDisabled());
    expect(screen.getByLabelText(TEACHER)).toBeDisabled();
    fireEvent.click(screen.getByLabelText(EXAMS));
    expect(save()).toBeDisabled();

    await act(async () => answerRead());
    await waitFor(() => expect(screen.getByLabelText(ADMIN)).toBeChecked());
    expect(screen.getByLabelText(TEACHER)).not.toBeChecked();
    expect(screen.getByLabelText(EXAMS)).not.toBeChecked();

    fireEvent.click(screen.getByLabelText(EXAMS));
    expect(save()).toBeEnabled();
  });

  it('does not take a read still in flight when the save answers as the saved roles', async () => {
    renderTable();
    const answerSave = await removeTeacherFromAWithTheSaveHeld();
    await closeWithEscape();
    const answerRead = holdNextRead();
    await openFor('Person A');
    await waitFor(() => expect(readsOfA()).toHaveLength(2));
    await closeWithEscape();
    await act(async () => answerSave());
    await waitFor(() => expect(toast.success).toHaveBeenCalled());

    await openFor('Person A');
    await act(async () => answerRead());

    await waitFor(() => expect(screen.getByLabelText(ADMIN)).toBeChecked());
    expect(screen.getByLabelText(TEACHER)).not.toBeChecked();
    expect(save()).toBeDisabled();
  });

  it('drops ticks made on roles that a newer read has changed', async () => {
    const client = renderTable();
    await openFor('Person A');
    await waitFor(() => expect(screen.getByLabelText(TEACHER)).toBeChecked());
    fireEvent.click(screen.getByLabelText(ADMIN));
    expect(save()).toBeEnabled();

    stored.set('user-a', ['hod']);
    await act(() => client.invalidateQueries({ queryKey: ['staff-roles', 'user-a', 'org-a'] }));

    await waitFor(() => expect(screen.getByLabelText(HOD)).toBeChecked());
    expect(screen.getByLabelText(ADMIN)).not.toBeChecked();
    expect(screen.getByLabelText(TEACHER)).not.toBeChecked();
    expect(save()).toBeDisabled();
  });

  it('keeps the boxes and Save locked while the read after a late save is paused', async () => {
    const client = renderTable();
    const rolesOfA = () => client.getQueryState(['staff-roles', 'user-a', 'org-a']);
    const answerSave = await removeTeacherFromAWithTheSaveHeld();
    await closeWithEscape();
    await openFor('Person A');
    // This opening's read answers before the server applies the save.
    await waitFor(() => expect(readsOfA()).toHaveLength(2));
    await waitFor(() => expect(rolesOfA()?.fetchStatus).toBe('idle'));
    await waitFor(() => expect(screen.getByLabelText(TEACHER)).toBeChecked());

    act(() => onlineManager.setOnline(false));
    await act(async () => answerSave());
    await waitFor(() => expect(save()).toHaveTextContent('Save Changes'));
    await waitFor(() => expect(rolesOfA()?.fetchStatus).toBe('paused'));

    expect(screen.getByLabelText(TEACHER)).toBeDisabled();
    expect(screen.getByLabelText(EXAMS)).toBeDisabled();
    fireEvent.click(screen.getByLabelText(EXAMS));
    expect(save()).toBeDisabled();

    act(() => onlineManager.setOnline(true));
    await waitFor(() => expect(screen.getByLabelText(ADMIN)).toBeChecked());
    expect(screen.getByLabelText(TEACHER)).not.toBeChecked();
    await waitFor(() => expect(screen.getByLabelText(EXAMS)).toBeEnabled());
    fireEvent.click(screen.getByLabelText(EXAMS));
    fireEvent.click(save());
    await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(2));
    expect(backendApi.put).toHaveBeenLastCalledWith('/user-roles/user-a', {
      roles: ['admin', 'exam_officer'],
      organization_id: 'org-a',
    }, { ownOutcomeNotice: true });
  });

  it('reads the roles again when a late save fails after the server applied it', async () => {
    renderTable();
    const answerSave = await removeTeacherFromAWithTheSaveHeld(holdNextSaveThatLosesItsAnswer);
    await closeWithEscape();
    await openFor('Person A');
    await waitFor(() => expect(readsOfA()).toHaveLength(2));
    await waitFor(() => expect(screen.getByLabelText(TEACHER)).toBeChecked());

    await act(async () => answerSave());

    // The dialog that sent it is gone; this opening still has to hear about it.
    expect(await screen.findByText(/could not confirm whether the roles/i)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(ADMIN)).toBeChecked());
    expect(screen.getByLabelText(TEACHER)).not.toBeChecked();
    await waitFor(() => expect(screen.getByLabelText(EXAMS)).toBeEnabled());
    fireEvent.click(screen.getByLabelText(EXAMS));
    fireEvent.click(save());
    await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(2));
    expect(backendApi.put).toHaveBeenLastCalledWith('/user-roles/user-a', {
      roles: ['admin', 'exam_officer'],
      organization_id: 'org-a',
    }, { ownOutcomeNotice: true });
  });
});
