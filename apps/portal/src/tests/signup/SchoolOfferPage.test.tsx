/**
 * P8-61: the owner of record finds School Plan in the menu and reads the
 * published trial and price. The real sidebar, route guard, capability hook and
 * projection store; only the signed-in user and the transport are stubbed.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ get: vi.fn() }));
const TENANT = '00000000-0000-4000-8000-000000000001';
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: TENANT, school_id: null },
    roles: [],
    grantSchools: ['00000000-0000-4000-8000-000000000002'],
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
    getCurrentTenantId: () => TENANT,
    refreshUserData: async () => undefined,
  }),
}));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false,
    error: null,
    refetch: vi.fn(),
    shouldRedirect: false,
    redirectPath: null,
  }),
}));
vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn(async () => ({ must_change_password: false })),
}));
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({ hasFeature: async () => false }),
}));
vi.mock('@/lib/auth/securityAuditLogger', () => ({
  logUnauthorizedAccess: vi.fn(async () => undefined),
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: state.get, post: vi.fn() } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: vi.fn() } }));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { identityRoutes } from '@/routes/identity.routes';
import { emittable } from '@/tests/support/capability-stand-in';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import SchoolOfferPage from '@/pages/signup/SchoolOfferPage';

const OFFER = {
  school_ref: '00000000-0000-4000-8000-000000000002',
  trial_days: 30,
  trial_terms_ref: 'trial-terms:t;price-list:p',
  price: {
    region: 'KENYA',
    currency: 'KES',
    period: 'term',
    unit_minor: '12500',
    minimum_minor: '1500000',
    price_list_version_id: 'p',
    region_map_version_id: 'r',
  },
};
const refusal = (status: number, code: string) =>
  Object.assign(new Error(code), { response: { status, data: { error: { code } } } });

function serves(grants: string[], offer: () => Promise<unknown>) {
  const ids = emittable(grants);
  expect([...ids].sort()).toEqual([...grants].sort());
  state.get.mockImplementation(async (url: string) => {
    if (url === '/me/capabilities') {
      return {
        data: {
          release_state: 'ADMITTED',
          reason_code: 'admitted',
          surface: 'portal',
          items: [...ids].map((operation_id) => ({
            operation_id,
            release_state: 'ADMITTED',
            reason_code: 'admitted',
          })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      };
    }
    if (url === '/practice/school-offer') return offer();
    return { data: { data: [], items: [], next_cursor: null } };
  });
}

/** `start` is a bound screen the person's own grant admits. */
function open(start = '/identity/invitations') {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[start]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route
              element={
                <>
                  <AppSidebar />
                  <Outlet />
                </>
              }
            >
              <Route path={start} element={<p>start page</p>} />
              <Route
                path="/school-plan"
                element={
                  <RBACRoute path="/school-plan">
                    <SchoolOfferPage />
                  </RBACRoute>
                }
              />
            </Route>
          </Route>
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const followMenu = async () =>
  fireEvent.click(await screen.findByRole('link', { name: 'School Plan' }));
const offerReads = () => state.get.mock.calls.filter(([url]) => url === '/practice/school-offer');

beforeEach(() => {
  __resetProjectionStoreForTests();
  state.get.mockReset();
});

describe('P8-61 School Plan', () => {
  it('is mounted in the identity route table', () => {
    expect(identityRoutes.map((route) => route.path)).toContain('/school-plan');
  });

  it('takes a stored holder from the menu to the published trial and price', async () => {
    serves(['BP-INVITATION-ISSUE-001'], async () => ({ data: OFFER }));
    open();
    await followMenu();
    expect(await screen.findByText('Free trial: 30 days.')).toBeInTheDocument();
    expect(
      screen.getByText('KES 125.00 per active student per term, paid in advance.')
    ).toBeInTheDocument();
    expect(screen.getByText('Minimum per term: KES 15,000.00.')).toBeInTheDocument();
    // The request names no school.
    expect(offerReads()[0]).toEqual(['/practice/school-offer']);
  });

  it('gives a person without the grant no entry and no read', async () => {
    serves(['BP-ACADEMIC-COHORT-001'], async () => ({ data: OFFER }));
    open('/academic/cohort-versions');
    expect(await screen.findByText('start page')).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Classes and Cohorts' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'School Plan' })).not.toBeInTheDocument();
    expect(offerReads()).toHaveLength(0);
  });

  it.each([
    ['SCHOOL_OFFER_NOT_PERMITTED', 403, 'There is no sign-up offer for your account.'],
    ['RELEASE.OPERATION.DISABLED', 404, "This is not available in your school's release."],
  ])('says what %s means', async (code, status, copy) => {
    serves(['BP-INVITATION-ISSUE-001'], async () => {
      throw refusal(status, code);
    });
    open();
    await followMenu();
    expect(await screen.findByText(copy)).toBeInTheDocument();
  });

  it('never shows a failed read as no offer, and retries', async () => {
    let fail = true;
    serves(['BP-INVITATION-ISSUE-001'], async () => {
      if (fail) throw refusal(500, 'INTERNAL_SERVER_ERROR');
      return { data: OFFER };
    });
    open();
    await followMenu();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText(/There is no sign-up offer/)).not.toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Free trial: 30 days.')).toBeInTheDocument();
  });
});
