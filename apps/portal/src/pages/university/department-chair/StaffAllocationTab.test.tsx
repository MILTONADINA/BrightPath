/**
 * features/feature-62 D4 anchor (FR-018, BP-TERTIARY-UNIT-APPOINT-AC-001): the
 * department-chair Staff Allocation tab shows academic-office appointments as
 * facts that grant nothing, links to the separate grant screen, labels an
 * ended office as refusing office actions and shows the server's recheck
 * refusal by its code. Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const ORG = '22222222-2222-4222-8222-222222222222';
const get = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: (...a: unknown[]) => get(...a) } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));

import { StaffAllocationTab } from './StaffAllocationTab';

const NOW = new Date('2026-11-12T10:00:00.000Z');
const CHAIR_STAFF = '11111111-0000-4000-8000-000000000001';
const DEAN_STAFF = '11111111-0000-4000-8000-000000000002';

const fact = (id: string, staffId: string, office: string, extra: Record<string, unknown>) => ({
  id,
  organization_id: ORG,
  stable_id: `stable-${id}`,
  version_no: 1,
  supersedes_id: null,
  office_code: office,
  unit_kind: office === 'DEAN' ? 'faculty' : 'department',
  unit_stable_id: `unit-${id}`,
  unit_version_id: `unit-version-${id}`,
  staff_id: staffId,
  policy_ref: 'office-policy-v1',
  effective_from: '2026-01-01T00:00:00.000Z',
  effective_to: null,
  ended_at: null,
  end_reason: null,
  created_at: '2026-01-01T00:00:00.000Z',
  authority_effect: 'none',
  ...extra,
});

const ENDED = fact('ap-ended', CHAIR_STAFF, 'DEPARTMENT_CHAIR', {
  ended_at: '2026-11-01T00:00:00.000Z',
  end_reason: 'Term finished',
});
const CURRENT = fact('ap-current', DEAN_STAFF, 'DEAN', {});

function renderTab(assignError?: unknown) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <StaffAllocationTab
          staffMembers={[
            { id: CHAIR_STAFF, users: { email: 'chair@school.test' } },
            { id: DEAN_STAFF, users: { email: 'dean@school.test' } },
          ]}
          courses={[]}
          onAssign={vi.fn()}
          assignError={assignError}
          now={NOW}
        />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  get.mockReset();
  get.mockResolvedValue({ data: { data: [ENDED, CURRENT], meta: { limit: 50, hasMore: false, nextCursor: null } } });
});

describe('StaffAllocationTab', () => {
  it('BP-TERTIARY-UNIT-APPOINT-AC-001: An appointment is a fact that grants nothing and is rechecked', async () => {
    renderTab({ response: { status: 403, data: { code: 'TERTIARY.OFFICE.NOT_HELD' } } });

    // The appointment is a fact: it grants nothing and points to the grant screen.
    const chairCard = await screen.findByLabelText('Office appointments of chair@school.test');
    expect(await within(chairCard).findByText(/Department chair/)).toBeInTheDocument();
    expect(within(chairCard).getByText('Grants nothing')).toBeInTheDocument();
    expect(screen.getByText(/It does not grant access/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'access grants screen' })).toHaveAttribute('href', '/admin/users-roles');

    // Ending the office means office actions are refused; history remains visible.
    expect(within(chairCard).getByText('Ended: office actions are refused')).toBeInTheDocument();
    expect(within(chairCard).getByText(/ended 2026-11-01T00:00:00.000Z/)).toBeInTheDocument();
    const deanCard = screen.getByLabelText('Office appointments of dean@school.test');
    expect(within(deanCard).getByText('Current office fact')).toBeInTheDocument();
    expect(within(deanCard).queryByText(/refused/)).not.toBeInTheDocument();

    // The server's boundary recheck refusal is shown by its code.
    expect(
      screen.getByText(/This action needs a current office appointment\. The office has ended or expired/),
    ).toBeInTheDocument();

    // Nothing on the screen claims the appointment granted access.
    expect(screen.queryByText(/access (was )?granted/i)).not.toBeInTheDocument();

    // Read through the backend, scoped to the acting school, bounded page.
    expect(get).toHaveBeenCalledWith('/university/appointments', {
      params: { organization_id: ORG, limit: 50 },
    });
  });
});
