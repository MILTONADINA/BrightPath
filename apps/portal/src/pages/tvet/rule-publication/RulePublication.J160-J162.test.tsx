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
let voidedFail = false;
let noCertification = false;

const pending = (author: string, payload: object, extra: object = {}) => ({
  data: { data: [{ id: 'request-1', author_id: author, payload, decision: null, ...extra }], next_cursor: null },
});
let ruleRequests = { data: { data: [] as object[], next_cursor: null } };
let invalidationRequests = { data: { data: [] as object[], next_cursor: null } };

const voided = (id: string, name: string, result: string) => ({
  id, kind: 'award_decision', learner: 'A-1 - Lee Ray', name, result, recorded_by: 'Ann Assessor',
});

function backend(ids: string[]) {
  state.get.mockImplementation(async (url: string, config?: unknown) => {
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
          programmes: noCertification ? [] : [{ id: 'programme-1', name: 'Welding' }],
          certification_rule_versions: [],
        },
      };
    }
    if (url === '/tvet/outcome-invalidation-choices') {
      return { data: { learners: [{ id: 'student-1', label: 'A-1 - Lee Ray' }], outcomes: [] } };
    }
    if (url === '/tvet/competency-rule-requests') return ruleRequests;
    if (url === '/tvet/outcome-invalidation-requests') return invalidationRequests;
    if (url === '/tvet/outcome-invalidation-requests/request-1/voided-results') {
      if (voidedFail) throw { response: { status: 500, data: {} } };
      const next = (config as { params: { after_id?: string } }).params.after_id;
      return {
        data: {
          requested_by: 'Dee Drafter',
          total: 2,
          data: [
            next
              ? voided('r-2', 'Welding', 'award')
              : { ...voided('r-1', 'theory', 'competent'), kind: 'component_outcome' },
          ],
          next_cursor: next ? null : 'r-1',
        },
      };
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
  voidedFail = false;
  noCertification = false;
  ruleRequests = { data: { data: [], next_cursor: null } };
  invalidationRequests = { data: { data: [], next_cursor: null } };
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

const invalidationPayload = {
  outcomeId: 'outcome-1',
  reason: 'Wrong learner assessed',
  evidenceRef: 'ref-9',
  effectiveFrom: '2026-01-01T00:00:00.000Z',
};
const approve = () => screen.queryByRole('button', { name: 'Approve' });
const fill = () => {
  fireEvent.change(screen.getByRole('textbox', { name: /Review reason/ }), { target: { value: 'ok' } });
  fireEvent.change(screen.getByRole('textbox', { name: /Review evidence/ }), { target: { value: 'e' } });
};

describe('J160-J162-SCREENS AC5: the approver sees what is voided', () => {
  it('gives the number and each result by learner name, a page at a time', async () => {
    invalidationRequests = pending('someone-else', invalidationPayload);
    backend([EVIDENCE]);
    open(PAGE);
    expect(await screen.findByText('Approving voids 1 result.')).toBeInTheDocument();
    expect(screen.getByText(/1 award decision cites it. Approving does not change it/)).toBeInTheDocument();
    expect(screen.getByText('Voided: A-1 - Lee Ray: theory, competent (recorded by Ann Assessor)')).toBeInTheDocument();
    expect(screen.getByText('Asked by Dee Drafter')).toBeInTheDocument();
    expect(screen.getByText('Reason: Wrong learner assessed')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show more results' }));
    expect(
      await screen.findByText('Cites it, not changed: A-1 - Lee Ray: Welding, award (recorded by Ann Assessor)'),
    ).toBeInTheDocument();
    fill();
    expect(approve()).toBeEnabled();
  });

  it('offers no decision when the results cannot be read', async () => {
    voidedFail = true;
    invalidationRequests = pending('someone-else', invalidationPayload);
    backend([EVIDENCE]);
    open(PAGE);
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    fill();
    expect(approve()).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeDisabled();
  });

  it('names the programme and certification version of a rule request', async () => {
    ruleRequests = pending(
      'someone-else',
      { programmeId: 'programme-1', ruleKey: 'welding-core', definition: { a: 1 } },
      { subject: { programme: 'Welding', certification_version: 'Version 2: doc-7' } },
    );
    backend([RULES]);
    open(PAGE);
    expect(await screen.findByText('Programme: Welding')).toBeInTheDocument();
    expect(screen.getByText('Certification rule version: Version 2: doc-7')).toBeInTheDocument();
    expect(screen.getByText('Rule name: welding-core')).toBeInTheDocument();
  });
});

describe('J160-J162-SCREENS AC6: one named approver', () => {
  it('tells the author in a sentence, with no decision button', async () => {
    ruleRequests = pending('person-1', { ruleKey: 'welding-core' });
    backend([RULES]);
    open(PAGE);
    expect(
      await screen.findByText(/A second named approver has to decide this request/),
    ).toBeInTheDocument();
    expect(approve()).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument();
  });

  it('says so instead of offering a form nothing can complete', async () => {
    noCertification = true;
    backend([RULES]);
    open(PAGE);
    expect(
      await screen.findByText(/no certification rule version to draft from/),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Submit for review' })).not.toBeInTheDocument();
  });
});
