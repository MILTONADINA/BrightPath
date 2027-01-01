/**
 * BM-048: a role save that is still pending, or answers late, stays with the
 * person it was pressed for.
 *
 * Runs the real StaffTable, dialog and query client, because the defect lives in
 * the wiring: Escape and a backdrop click close the dialog while it saves, and
 * the next person opened in it takes over the pending save.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';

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

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn((path: string) =>
      Promise.resolve({
        data: [
          path.endsWith('user-b')
            ? { role: 'hod', organization_id: 'org-b' }
            : { role: 'teacher', organization_id: 'org-a' },
        ],
      }),
    ),
    put: vi.fn(() => Promise.resolve({ data: {} })),
  },
}));

import { StaffTable } from '@/components/staff/StaffTable';
import { backendApi } from '@/lib/backend-api';
import { queryClient as appQueryClient } from '@/lib/queryClient';
import { toast } from 'sonner';

const TEACHER = 'Subject Teacher';
const ADMIN = 'Administrator / Secretary';
const HOD = 'Head of Department';
const EXAMS = 'Examination Officer';

function renderTable() {
  // The app's own defaults (refetchOnMount: false), so a reopen behaves as shipped.
  const client = new QueryClient({ defaultOptions: appQueryClient.getDefaultOptions() });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <StaffTable searchQuery="" roleFilter="all" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

async function openFor(name: string) {
  fireEvent.click(await screen.findByRole('button', { name: `Manage roles for ${name}` }));
}

async function tickAdminForPersonA() {
  await openFor('Person A');
  await waitFor(() => expect(screen.getByLabelText(TEACHER)).toBeChecked());
  fireEvent.click(screen.getByLabelText(ADMIN));
}

async function closeWithEscape() {
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}

/** Holds the next PUT open; the returned function answers it. */
function holdNextSave() {
  let answer: () => void = () => {
    throw new Error('no save was sent');
  };
  vi.mocked(backendApi.put).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        answer = () => resolve({ data: {} });
      }),
  );
  return () => answer();
}

/** Press Save for A, close while it is pending, then open B. */
async function saveForAThenOpenB() {
  await tickAdminForPersonA();
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(1));
  await closeWithEscape();
  await openFor('Person B');
  await waitFor(() => expect(screen.getByLabelText(HOD)).toBeChecked());
}

describe('ManageRolesDialog keeps a pending save with its own person (BM-048)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    onlineManager.setOnline(true);
  });

  it('sends one PUT for two immediate Save clicks', async () => {
    const finish = holdNextSave();
    renderTable();
    await tickAdminForPersonA();
    const save = screen.getByRole('button', { name: 'Save Changes' });
    await act(async () => { save.click(); save.click(); });
    expect(backendApi.put).toHaveBeenCalledTimes(1);
    await act(async () => finish());
  });

  it('sends a save pressed offline at once, to the person it was pressed for, never the next one', async () => {
    renderTable();
    await tickAdminForPersonA();

    // Writes are online-only (app default networkMode 'always'): nothing is held
    // to be sent after the next person is opened.
    act(() => onlineManager.setOnline(false));
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
    await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(1));
    expect(backendApi.put).toHaveBeenCalledWith('/user-roles/user-a', {
      roles: ['teacher', 'admin'],
      organization_id: 'org-a',
    }, { ownOutcomeNotice: true });

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await openFor('Person B');
    act(() => onlineManager.setOnline(true));
    await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
    expect(backendApi.put).toHaveBeenCalledTimes(1);
  });

  it('keeps a person locked while their own save is pending, after another was opened', async () => {
    holdNextSave();
    renderTable();
    await saveForAThenOpenB();
    await closeWithEscape();
    await openFor('Person A');

    expect(await screen.findByRole('button', { name: 'Saving...' })).toBeDisabled();
    expect(screen.getByLabelText(EXAMS)).toBeDisabled();
  });

  it("leaves the next person's dialog open when the earlier save answers", async () => {
    const answerSave = holdNextSave();
    const client = renderTable();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    await saveForAThenOpenB();

    await act(async () => answerSave());
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    // Longer than the dialog's exit transition, so a close would be visible.
    await act(() => new Promise((resolve) => setTimeout(resolve, 600)));

    expect(screen.queryByRole('dialog')).not.toBeNull();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['staff-roles', 'user-a', 'org-a'] });
    expect(invalidate).not.toHaveBeenCalledWith({ queryKey: ['staff-roles', 'user-b', 'org-b'] });
  });

  it("keeps the next person's boxes usable and their ticks, before and after the answer", async () => {
    const answerSave = holdNextSave();
    renderTable();
    await saveForAThenOpenB();

    expect(screen.getByLabelText(EXAMS)).toBeEnabled();
    fireEvent.click(screen.getByLabelText(EXAMS));
    await act(async () => answerSave());
    await waitFor(() => expect(toast.success).toHaveBeenCalled());

    expect(screen.getByLabelText(EXAMS)).toBeChecked();
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeEnabled();
  });
});
