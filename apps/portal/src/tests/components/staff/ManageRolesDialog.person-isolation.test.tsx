/**
 * BM-048: the Manage roles dialog never carries one person's ticks to another.
 *
 * Runs the real StaffTable, dialog and checkboxes, because the defect lives in
 * the wiring: one dialog instance stays mounted while the selected person
 * changes, and Escape or a backdrop click closes it from inside MUI.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [] }),
}));

vi.mock('@/hooks/useMobile', () => ({ useIsMobile: () => false }));

vi.mock('@/hooks/queries/useStaff', () => {
  const member = (id: string, userId: string, name: string) => ({
    id,
    user_id: userId,
    profiles: { full_name: name },
    designation: 'teacher',
    employment_status: 'active',
  });
  const data = [member('staff-a', 'user-a', 'Person A'), member('staff-b', 'user-b', 'Person B')];
  return { useAllStaff: () => ({ data, isLoading: false, error: null }) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: vi.fn((path: string) =>
      Promise.resolve({ data: [{ role: path.endsWith('user-b') ? 'hod' : 'teacher' }] }),
    ),
    put: vi.fn(() => Promise.resolve({ data: {} })),
  },
}));

import { StaffTable } from '@/components/staff/StaffTable';
import { backendApi } from '@/lib/backend-api';

const TEACHER = 'Subject Teacher';
const ADMIN = 'Administrator / Secretary';
const HOD = 'Head of Department';
const EXAMS = 'Examination Officer';

const closePaths = {
  Escape: () => {
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
  },
  'a backdrop click': () => {
    const container = document.querySelector('.MuiDialog-container');
    if (!container) throw new Error('dialog container not found');
    fireEvent.mouseDown(container);
    fireEvent.click(container);
  },
};

async function openFor(name: string) {
  fireEvent.click(await screen.findByRole('button', { name: `Manage roles for ${name}` }));
}

describe('ManageRolesDialog keeps each person to their own ticks (BM-048)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each(Object.entries(closePaths))(
    'does not carry ticks to the next person after %s',
    async (_name, close) => {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      render(
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <StaffTable searchQuery="" roleFilter="all" />
          </MemoryRouter>
        </QueryClientProvider>,
      );

      await openFor('Person A');
      fireEvent.click(await screen.findByLabelText(ADMIN));
      expect(screen.getByLabelText(ADMIN)).toBeChecked();

      close();
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

      await openFor('Person B');
      await waitFor(() => expect(backendApi.get).toHaveBeenCalledWith('/user-roles/user-b'));
      await screen.findByLabelText(HOD);

      await waitFor(() => expect(screen.getByLabelText(HOD)).toBeChecked());
      expect(screen.getByLabelText(ADMIN)).not.toBeChecked();
      expect(screen.getByLabelText(TEACHER)).not.toBeChecked();
      expect(screen.getByRole('button', { name: 'Save Changes' })).toBeDisabled();

      fireEvent.click(screen.getByLabelText(EXAMS));
      fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

      await waitFor(() => expect(backendApi.put).toHaveBeenCalledTimes(1));
      expect(backendApi.put).toHaveBeenCalledWith('/user-roles/user-b', {
        roles: ['hod', 'exam_officer'],
        expected_roles: ['hod'],
        organization_id: undefined,
      });
    },
  );
});
