/**
 * J160/J162 (feature 91 J160-J162-SCREENS): a person with no role label reaches
 * the screen from the sidebar by the approve duty alone, and every record id on
 * it comes from a list.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: 'tenant-1' },
    roles: [],
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
    getCurrentOrganizationId: () => 'school-1',
    signOut: vi.fn(),
  }),
}));
vi.mock('@/hooks/useOnboardingStatus', () => ({
  useOnboardingStatus: () => ({
    isLoading: false, error: null, refetch: vi.fn(), shouldRedirect: false, redirectPath: null,
  }),
}));
vi.mock('@/lib/api/profile', () => ({
  fetchPasswordChangeStatus: vi.fn(async () => ({ must_change_password: false })),
}));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => false }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn(async () => undefined) }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: state.get, post: state.post } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: state.post } }));
vi.mock('@/lib/web-session/session-mode', () => ({
  isBffSessionMode: () => true,
  getPortalSessionMode: () => 'bff',
}));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import RulePublicationPage from './RulePublicationPage';

const PAGE = '/tvet/units/rule-publication';
const RULES = 'BP-TVET-RULE-PUBLICATION-001:APPROVE';
const EVIDENCE = 'BP-TVET-EVIDENCE-INVALIDATION-001:APPROVE';

let choicesFail = false;

function backend(ids: string[]) {
  state.get.mockImplementation(async (url: string) => {
    if (url === '/me/capabilities') {
      return {
        data: {
          release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
          items: ids.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      };
    }
    if (url === '/tvet/competency-rule-choices') {
      if (choicesFail) throw { response: { status: 500, data: {} } };
      return {
        data: {
          programmes: [{ id: 'programme-1', name: 'Welding' }],
          certification_rule_versions: [],
        },
      };
    }
    if (url === '/tvet/outcome-invalidation-choices') {
      return { data: { learners: [{ id: 'student-1', label: 'A-1 - Lee Ray' }], outcomes: [] } };
    }
    if (url === '/tvet/competency-rule-requests' || url === '/tvet/outcome-invalidation-requests') {
      return { data: { data: [], next_cursor: null } };
    }
    throw new Error(`unexpected ${url}`);
  });
}

function open(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <AppSidebar />
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path={PAGE} element={<RBACRoute path={PAGE}><RulePublicationPage /></RBACRoute>} />
          </Route>
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const entry = () => screen.queryAllByRole('link', { name: /Competency rules/i });

beforeEach(() => {
  __resetProjectionStoreForTests();
  choicesFail = false;
  state.get.mockReset();
  state.post.mockReset();
});

describe('J160-J162-SCREENS AC3: the way in', () => {
  it('opens the rule screen from the sidebar and picks the programme from a list', async () => {
    backend([RULES]);
    open('/start');
    await waitFor(() => expect(entry().length).toBeGreaterThan(0));
    fireEvent.click(entry()[0]);
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Programme/i }));
    expect(within(await screen.findByRole('listbox')).getByText('Welding')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Outcome invalidations' })).not.toBeInTheDocument();
  });

  it('opens for a person named for invalidations only', async () => {
    backend([EVIDENCE]);
    open(PAGE);
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Learner/i }));
    expect(within(await screen.findByRole('listbox')).getByText('A-1 - Lee Ray')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Rule versions' })).not.toBeInTheDocument();
  });

  it('shows no entry and keeps the screen shut without either duty', async () => {
    backend([]);
    open(PAGE);
    await waitFor(() =>
      expect(state.get.mock.calls.some(([url]) => url === '/me/capabilities')).toBe(true),
    );
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Competency rules and invalidations' })).not.toBeInTheDocument(),
    );
    expect(entry()).toHaveLength(0);
    expect(state.get).not.toHaveBeenCalledWith('/tvet/competency-rule-choices', expect.anything());
  });
});

describe('J160-J162-SCREENS AC2: a failed list read', () => {
  it('is announced, never shown as an empty list', async () => {
    choicesFail = true;
    backend([RULES]);
    open(PAGE);
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
  });
});
