/**
 * FR-022 — a grant-only teacher reaches grade entry from what the product
 * shows: the sidebar entry, then their own assessment list. Only the network
 * and the signed-in session are stand-ins; the layout's sidebar, the route,
 * its guard, the capability projection and the page are the real ones.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';

const { get, session } = vi.hoisted(() => ({
  get: vi.fn(),
  session: { auth: {} as Record<string, unknown> },
}));

vi.mock('@/lib/api/backend-api-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  backendApi: { get, post: vi.fn(), put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => session.auth }));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => true }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: async () => {} }));
vi.mock('@/components/layout/AppHeader', () => ({ AppHeader: () => null }));
vi.mock('@/components/pwa/PWAInstallPrompt', () => ({ PWAInstallPrompt: () => null }));
vi.mock('@/components/mobile/BottomNav', () => ({ BottomNav: () => null }));
vi.mock('@/components/common/HelpReportFAB', () => ({ HelpReportFAB: () => null }));
vi.mock('@/components/tenancy-lifecycle/TenantRestrictedBanner', () => ({ TenantRestrictedBanner: () => null }));

import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { RoleBasedLayout } from '@/components/layout/RoleBasedLayout';
import { sharedRoutes } from '@/routes/shared.routes';

const LIST = '/academic-publication/grades/draft-assessments';
const ASSESSMENT = '11111111-1111-4111-8111-111111111111';
const COHORT = `/academic-publication/grades/drafts/${ASSESSMENT}/cohort`;
const DRAFT = 'BP-GRADE-DRAFT-001';
const SUBMIT = 'BP-GRADE-SUBMIT-001';
const PAGE_LOAD = { timeout: 15_000 };
const SLOW = 30_000;

function refused() {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('refused', 'ERR_BAD_REQUEST', config, {}, {
    status: 403, statusText: 'Forbidden', headers: {}, config,
    data: { error: { code: 'ACADEMIC.CAPABILITY.NOT_GRANTED', message: 'refused' } },
  });
}

/** A grant-only principal: no role label; the server admits `operations`. */
function signIn(name: string, operations: string[], assessments: unknown[]) {
  session.auth = {
    user: { id: name },
    profile: { id: name, tenant_id: 'tenant-1', full_name: 'Test Teacher' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
    getCurrentOrganizationId: () => 'school-1',
  };
  get.mockImplementation((url: string) => {
    if (url === '/me/capabilities') {
      return Promise.resolve({ data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: operations.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      } });
    }
    if (url === LIST) return Promise.resolve({ data: { items: assessments, pagination: 'LIVE_KEYSET', next_cursor: null } });
    if (url === COHORT) {
      return Promise.resolve({ data: {
        assessment_id: ASSESSMENT, max_value: '40', truncated: false, latest_versions: [],
        learners: [{ learner_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', label: 'Esi Asante' }],
      } });
    }
    // The single-assessment read is admitted by role label only.
    if (url === `/assessments/${ASSESSMENT}`) return Promise.reject(refused());
    return Promise.reject(new Error(`unexpected read ${url}`));
  });
}

function renderAt(path: string) {
  const entry = sharedRoutes.find((candidate) => candidate.path === '/grades/class-entry');
  const router = createMemoryRouter(
    [
      { path: '/notifications', element: <RoleBasedLayout />, children: [{ index: true, element: <p>Start</p> }] },
      entry!,
    ],
    { initialEntries: [path] },
  );
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

async function openFromSidebar() {
  renderAt('/notifications');
  fireEvent.click(await screen.findByRole('link', { name: 'Grade Entry' }, PAGE_LOAD));
}

const MINE = { id: ASSESSMENT, name: 'Form 2 maths test', subject_name: 'Mathematics', class_name: 'Form 2 East', max_value: '40' };
const calls = () => get.mock.calls.map(([url]) => url);

beforeEach(() => {
  get.mockReset();
  __resetProjectionStoreForTests();
});
afterEach(cleanup);

describe('BP-GRADE-DRAFT-001 FR-022 grade entry from the teacher own list', () => {
  it('BP-GRADE-DRAFT-001 FR-022: a grant-only teacher opens class entry from the list without typing an id', async () => {
    signIn('teacher', [DRAFT, SUBMIT], [MINE]);
    await openFromSidebar();

    fireEvent.click(await screen.findByRole('button', { name: 'Open Form 2 maths test' }, PAGE_LOAD));

    expect(await screen.findByText('Esi Asante', {}, PAGE_LOAD)).toBeInTheDocument();
    expect(calls()).toContain(COHORT);
    // FR-022: no screen asks for a typed identifier.
    expect(screen.queryByRole('textbox', { name: 'Assessment ID' })).toBeNull();
  }, SLOW);

  it('BP-GRADE-DRAFT-001 FR-022: the entry heading comes from the list, and no role-gated read is made', async () => {
    signIn('teacher-heading', [DRAFT, SUBMIT], [MINE]);
    await openFromSidebar();

    fireEvent.click(await screen.findByRole('button', { name: 'Open Form 2 maths test' }, PAGE_LOAD));

    expect(
      await screen.findByRole('heading', { name: 'Form 2 maths test' }, PAGE_LOAD),
    ).toBeInTheDocument();
    expect(calls().filter((url) => String(url).startsWith('/assessments'))).toEqual([]);
  }, SLOW);

  it('BP-GRADE-DRAFT-001 FR-022: a teacher without the assignment is shown no assessment', async () => {
    signIn('unassigned-teacher', [DRAFT, SUBMIT], []);
    await openFromSidebar();

    expect(await screen.findByText('No assessment is assigned to you.', {}, PAGE_LOAD)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Open Form/ })).toBeNull();
    expect(calls()).not.toContain(COHORT);
  }, SLOW);

  it('INV-TRUTH-001 FR-022: a failed list read is not shown as empty and can be retried', async () => {
    signIn('teacher-offline', [DRAFT, SUBMIT], [MINE]);
    const answered = get.getMockImplementation()!;
    let failed = false;
    get.mockImplementation((url: string) => {
      if (url === LIST && !failed) {
        failed = true;
        return Promise.reject(new Error('Network Error'));
      }
      return answered(url);
    });
    await openFromSidebar();

    expect(await screen.findByText('Your assessments could not be loaded', {}, PAGE_LOAD)).toBeInTheDocument();
    expect(screen.queryByText('No assessment is assigned to you.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /retry|try again/i }));
    expect(await screen.findByRole('button', { name: 'Open Form 2 maths test' }, PAGE_LOAD)).toBeInTheDocument();
  }, SLOW);

  // A role label still opens the route when the release does not offer the list.
  it.each([
    ['the list operation is not admitted', 'ADMITTED'],
    ['the release authority is unavailable', 'AUTHORITY_UNAVAILABLE'],
  ])('BP-RELEASE-AC-001: says when the release does not offer the list (%s)', async (name, state) => {
    signIn(name, [SUBMIT], [MINE]);
    session.auth.roles = [{ role: 'teacher' }];
    session.auth.hasRole = (role: string) => role === 'teacher';
    const answered = get.getMockImplementation()!;
    get.mockImplementation(async (url: string) => {
      const response = await answered(url);
      return url === '/me/capabilities' ? { data: { ...response.data, release_state: state } } : response;
    });
    renderAt('/grades/class-entry');

    expect(
      await screen.findByText("This is not available in your school's release.", {}, PAGE_LOAD),
    ).toBeInTheDocument();
    expect(screen.queryByText('Choose an assessment')).toBeNull();
    expect(calls()).not.toContain(LIST);
  }, SLOW);


  it('BP-RELEASE-AC-001: says when the release does not offer the list (the list read is refused)', async () => {
    signIn('teacher-refused-read', [DRAFT, SUBMIT], [MINE]);
    const answered = get.getMockImplementation()!;
    get.mockImplementation((url: string) => {
      if (url !== LIST) return answered(url);
      const config = { headers: new AxiosHeaders() };
      return Promise.reject(new AxiosError('unavailable', 'ERR_BAD_RESPONSE', config, {}, {
        status: 503, statusText: 'Service Unavailable', headers: {}, config,
        data: { error: { code: 'RELEASE_AUTHORITY_UNAVAILABLE', message: 'unavailable' } },
      }));
    });
    await openFromSidebar();

    expect(
      await screen.findByText("This is not available in your school's release.", {}, PAGE_LOAD),
    ).toBeInTheDocument();
    expect(screen.queryByText('Your assessments could not be loaded')).toBeNull();
    expect(screen.queryByRole('button', { name: /retry|try again/i })).toBeNull();
  }, SLOW);

});
