import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));
vi.mock('@/hooks/useBoarding/use-custody-dashboard', () => ({
  useCustodyDormitories: () => ({ data: [{ id: 'd1', name: 'North' }], isError: false, isLoading: false }),
}));

import { DutyAssignmentScreen } from '@/components/duty-assignments/DutyAssignmentScreen';

const page = (data: unknown[]) => ({ data, meta: { hasMore: false, nextCursor: null } });
const base = { effective_from: '2026-01-01', effective_to: null, prior_id: null, ending_at: null };

function show(area: 'welfare' | 'hr') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DutyAssignmentScreen area={area} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('duty assignment screens show names (AS-BA-AC11, AS-HA-AC11, AS-HA-AC12)', () => {
  it('a boarding picker reads the approver staff list, not the staff register', async () => {
    get.mockImplementation((path: string) =>
      Promise.resolve(
        path.endsWith('/staff-options')
          ? page([{ id: 's1', staff_user_id: 'u1', name: 'Proof Subject', designation: 'Matron' }])
          : page([{ ...base, id: 'a1', dormitory_id: 'd1', staff_user_id: 'u1', capability: 'WELFARE_READ', staff_name: 'Proof Subject' }]),
      ),
    );
    show('welfare');
    expect(await screen.findByText('Proof Subject: North, Read welfare')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Staff member/ }));
    expect(await screen.findByRole('option', { name: 'Proof Subject - Matron' })).toBeInTheDocument();
    const paths = get.mock.calls.map((call) => call[0] as string);
    expect(paths).toContain('/boarding/schools/school-1/welfare-assignments/staff-options');
    expect(paths).not.toContain('/staff');
  });

  it('the staff history and employment picker show names', async () => {
    get.mockImplementation((path: string) =>
      Promise.resolve(
        path === '/hr/employments'
          ? page([{ id: 'e1', organization_id: 'school-1', status: 'active', effective_from: '2026-01-01', staff_name: 'Proof Subject' }])
          : page([{ ...base, id: 'a1', employment_id: 'e1', kind: 'department', target_id: 't1', staff_name: 'Proof Subject', target_name: 'Sciences' }]),
      ),
    );
    show('hr');
    expect(await screen.findByText('Proof Subject: department Sciences')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Employment/ }));
    expect(await screen.findByRole('option', { name: 'Proof Subject, from 2026-01-01, active' })).toBeInTheDocument();
  });
});
