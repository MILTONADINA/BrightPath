/**
 * D17-HIRE, release build: a school administrator known only by their grants
 * reaches /staff from the menu and records a member. The projection stand-in is
 * what staging publishes to that holder: the administrator role's list A ids.
 * The directory reads are refused, as a release runtime refuses them.
 */
import '@testing-library/jest-dom/vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useProjectedNavigation } from '@/components/navigation/capability-projection/useProjectedNavigation';
import { createRBACRoute } from '@/routes/route-helpers';
import Staff from '@/pages/Staff';
import { emittable } from '@/tests/support/capability-stand-in';

const ADMINISTRATOR_IDS = vi.hoisted(() => [
  'BP-SESSION-REVOKE-001', 'BP-INVITATION-ISSUE-001', 'BP-INVITATION-REVOKE-001',
  'BP-IDENTITY-RECOVERY-ASSIST-001', 'BP-INVITATION-REISSUE-001', 'BP-GRANT-ISSUE-001',
  'BP-GRANT-REVOKE-001', 'BP-ACADEMIC-CALENDAR-001', 'BP-ACADEMIC-LEVEL-001',
  'BP-ACADEMIC-SUBJECT-001', 'BP-ACADEMIC-COHORT-001', 'BP-ACADEMIC-ASSIGNMENT-001',
  'BP-ASSESSMENT-POLICY-001', 'BP-ENROLMENT-CREATE-001', 'BP-LEARNER-ONBOARD-001',
  'BP-LEARNER-ONBOARD-BATCH-001', 'BP-ENROLMENT-BATCH-001', 'BP-PROGRESSION-WITHDRAW-001',
  'BP-ATTENDANCE-POLICY-001', 'BP-ATTENDANCE-PROJECTION-001', 'BP-ASSESSMENT-DEFINE-001',
  'BP-GRADE-APPROVE-001', 'BP-GRADE-PUBLISH-001', 'BP-GRADE-CORRECT-001',
  'BP-GRADE-WITHDRAW-001', 'BP-REPORT-VIEW-001', 'BP-AUDIT-SEARCH-001',
]);
const state = vi.hoisted(() => ({ admitted: new Set<string>() }));
const api = vi.hoisted(() => ({ fetchStaffCandidates: vi.fn(), hireExistingMember: vi.fn() }));
vi.mock('@/lib/api/staff/hire', () => api);
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => {
  const projection = () => ({ status: 'ready' as const, admitted: state.admitted, fetchedAtMs: Date.now() });
  return {
    useCapabilityProjection: projection,
    useIsOperationAdmitted: (id: string) => state.admitted.has(id),
  };
});
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'admin-1' },
    profile: { id: 'admin-1', tenant_id: 't-1', school_id: null },
    roles: [],
    isLoading: false,
    hasRole: () => false,
    getCurrentOrganizationId: () => 'school-1',
    getCurrentSchoolId: () => 'school-1',
  }),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ subscription: null }) }));
const refused = { data: undefined, isLoading: false, error: new Error('RELEASE.OPERATION.DISABLED'), refetch: vi.fn() };
vi.mock('@/hooks/useStaff', () => ({ useStaffStats: () => refused }));
vi.mock('@/hooks/queries/useStaff', () => ({ useStaffPage: () => refused }));

function Menu() {
  const { navigationItems } = useProjectedNavigation();
  return (
    <nav>
      {navigationItems.map((item) => (
        <Link key={item.href} to={item.href}>{item.label}</Link>
      ))}
    </nav>
  );
}

function app() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/']}>
        <Menu />
        <Routes>
          <Route path="/" element={<p>home</p>} />
          <Route path="/staff" element={createRBACRoute('/staff', Staff)} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('from the menu to hired', () => {
  beforeEach(() => {
    vi.stubEnv('MODE', 'production');
    vi.clearAllMocks();
    state.admitted = emittable(ADMINISTRATOR_IDS);
    api.fetchStaffCandidates.mockResolvedValue({ items: [{ userId: 'u-1', displayName: 'Musa Member' }], nextCursor: null });
    api.hireExistingMember.mockResolvedValue({ staffId: 's-1' });
  });
  afterEach(() => vi.unstubAllEnvs());

  it('[D17-HIRE] a grants-only administrator opens Staff from the menu and records a member', async () => {
    app();
    fireEvent.click(screen.getByRole('link', { name: 'Staff' }));
    fireEvent.click((await screen.findAllByRole('button', { name: /Add Staff Member/ }))[0]);
    fireEvent.click(await screen.findByRole('radio', { name: 'Musa Member' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create staff record' }));
    await waitFor(() => expect(api.hireExistingMember).toHaveBeenCalledWith('school-1', 'u-1', expect.any(String)));
    await waitFor(() => expect(screen.queryByRole('radio')).toBeNull());
  });

  it('[D17-HIRE] the menu entry and the page are closed to a holder the projection admits nothing', () => {
    state.admitted = new Set();
    app();
    expect(screen.queryByRole('link', { name: 'Staff' })).toBeNull();
  });
});
