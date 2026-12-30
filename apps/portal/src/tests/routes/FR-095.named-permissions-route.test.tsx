/**
 * Named permissions (features/feature-30-principal-capabilities.md FR-095 to
 * FR-097): a grant-only administrator opens School access from the sidebar,
 * picks a person and a permission, sets a window, steps up, grants it, sees it
 * in the list and withdraws it, typing no id. The route element, guard,
 * capability projection, step-up provider and pages are the real ones; only the
 * network and the signed-in session are stand-ins.
 */
import type { ReactElement, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, MemoryRouter, RouterProvider } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';

const { get, post, fetchMock, session } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  fetchMock: vi.fn(),
  session: { auth: {} as Record<string, unknown> },
}));

vi.mock('@/lib/api/backend-api-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  backendApi: { get, post, put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => session.auth }));
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({ hasFeature: async () => true, subscription: null }),
}));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: async () => {} }));

import { useProjectedNavigation } from '@/components/navigation/capability-projection/useProjectedNavigation';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { StepUpProvider } from '@/components/web-session/useStepUp';
import { setCsrfProof } from '@/lib/web-session/csrf-proof';
import { isStatusUrl, statusBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import { adminRoutes } from '@/routes/admin.routes';
import { emittable } from '@/tests/support/capability-stand-in';

const SCREEN = '/admin/role-grants';
const ISSUE = 'BP-GRANT-ISSUE-001';
const REVOKE = 'BP-GRANT-REVOKE-001';
const ME = 'aaaaaaaa-0000-4000-8000-000000000001';
const SCHOOL = '1a000000-0000-4000-8000-00000000001a';
const PERSON = 'bbbbbbbb-0000-4000-8000-000000000002';
const BASE = `/access/schools/${SCHOOL}/capabilities`;
const PAGE_LOAD = { timeout: 15_000 };
const SLOW = 40_000;

interface Stored {
  id: string;
  capability: string;
  state: 'ACTIVE' | 'WITHDRAWN';
  effective_to: string;
}
let stored: Stored[] = [];
let releaseDisabled = false;
let ownRole = 'school_administrator';
let appointmentEnd: string | null = null;

function refusal(code: string, status: number) {
  const config = { headers: new AxiosHeaders() };
  const body = { error: { code } };
  return new AxiosError('refused', 'ERR_BAD_REQUEST', config, {}, {
    status, statusText: 'Refused', headers: {}, config, data: body,
  });
}

const grantRow = (row: Stored) => ({
  id: row.id, capability: row.capability, person_id: PERSON, person_name: 'Amina Staff',
  granted_by: ME, granted_by_name: 'Test Administrator',
  effective_from: '2026-12-23T08:00:00.000Z', effective_to: row.effective_to,
  state: row.state, withdrawn_at: null, withdrawal_reason: null,
});

function signIn() {
  session.auth = {
    user: { id: ME },
    profile: { id: ME, tenant_id: 'tenant-1', full_name: 'Test Administrator' },
    roles: [], hasRole: () => false, isLoading: false,
    getCurrentOrganizationId: () => SCHOOL,
  };
  const operations = [...emittable([ISSUE, REVOKE])];
  get.mockImplementation((url: string) => {
    if (url === '/me/capabilities') {
      return Promise.resolve({ data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: operations.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      } });
    }
    if (url === '/access/role-grants') {
      return Promise.resolve({ data: { data: [{
        id: 'own-grant', principal_id: ME, principal_display_name: 'Test Administrator', role: ownRole,
        school_id: SCHOOL, operations: [], effective_from: '2026-01-01T00:00:00.000Z', effective_to: appointmentEnd,
        granted_by: { id: 'x', display_name: null }, granted_at: '2026-01-01T00:00:00.000Z', state: 'ACTIVE',
        revoked_at: null, revocation_reason: null,
      }], meta: { total: 1, page: 1, limit: 100, hasMore: false } } });
    }
    if (url === '/access/role-grants/candidates') {
      return Promise.resolve({ data: { data: [], meta: { total: 0, page: 1, limit: 25, hasMore: false } } });
    }
    if (url.startsWith(BASE) && releaseDisabled) {
      return Promise.reject(refusal('RELEASE.OPERATION.DISABLED', 404));
    }
    if (url === `${BASE}/catalogue`) {
      return Promise.resolve({ data: { pagination: 'LIVE_KEYSET', next_cursor: null, items: [
        { capability: 'department.read', label: 'View departments', group: 'Departments, files and facilities',
          second_factor: 'NONE', forbidden_beside: [] },
        { capability: 'payroll.prepare', label: 'Prepare payroll runs', group: 'Payroll',
          second_factor: 'REQUIRED', forbidden_beside: ['payroll.approve'] },
        { capability: 'payroll.approve', label: 'Approve payroll runs prepared by someone else', group: 'Payroll',
          second_factor: 'REQUIRED', forbidden_beside: ['payroll.prepare'] },
      ] } });
    }
    if (url === `${BASE}/grants`) {
      return Promise.resolve({ data: { pagination: 'LIVE_KEYSET', next_cursor: null, items: stored.map(grantRow) } });
    }
    if (url === `${BASE}/people`) {
      return Promise.resolve({ data: { pagination: 'LIVE_KEYSET', next_cursor: null,
        items: [{ id: PERSON, display_name: 'Amina Staff' }] } });
    }
    return Promise.reject(new Error(`unexpected read ${url}`));
  });
  post.mockImplementation((url: string, body: Record<string, string>) => {
    if (url === BASE) {
      stored = [{ id: 'grant-1', capability: body.capability, state: 'ACTIVE', effective_to: body.effective_to }];
      return Promise.resolve({ data: grantRow(stored[0]) });
    }
    if (url === `${BASE}/grant-1/withdrawals`) {
      stored = stored.map((row) => ({ ...row, state: 'WITHDRAWN' }));
      return Promise.resolve({ data: grantRow(stored[0]) });
    }
    return Promise.reject(new Error(`unexpected write ${url}`));
  });
}

function withProviders({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <StepUpProvider>{children}</StepUpProvider>
    </QueryClientProvider>
  );
}

function openScreen() {
  const route = adminRoutes.find((candidate) => candidate.path === SCREEN);
  const element = route?.children?.[0].element as ReactElement;
  const router = createMemoryRouter([{ path: SCREEN, element }, { path: '*', element: <p>another page</p> }], {
    initialEntries: [SCREEN],
  });
  render(<RouterProvider router={router} />, { wrapper: withProviders });
}

async function sidebarEntries() {
  const hook = renderHook(() => useProjectedNavigation(), {
    wrapper: ({ children }) => <MemoryRouter>{withProviders({ children })}</MemoryRouter>,
  });
  await waitFor(() => expect(hook.result.current.projectionUsable).toBe(true), PAGE_LOAD);
  return hook.result.current.navigationItems.map(({ label, href }) => ({ label, href }));
}

async function pick(label: RegExp, option: string) {
  const input = await screen.findByRole('combobox', { name: label }, PAGE_LOAD);
  fireEvent.mouseDown(input);
  fireEvent.click(await screen.findByRole('option', { name: new RegExp(option) }, PAGE_LOAD));
}

async function confirmStepUp() {
  fireEvent.change(await screen.findByLabelText(/Current password/, {}, PAGE_LOAD), {
    target: { value: 'ceremony-only-password' },
  });
  fireEvent.change(document.querySelector('#step-up-code')!, { target: { value: '123456' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
}

const inDays = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  stored = [];
  releaseDisabled = false;
  ownRole = 'school_administrator';
  appointmentEnd = null;
  __resetProjectionStoreForTests();
  vi.stubEnv('VITE_PORTAL_SESSION_MODE', 'bff');
  vi.stubGlobal('fetch', fetchMock);
  setCsrfProof('a'.repeat(43));
  fetchMock.mockImplementation(async (url: string) => new Response(JSON.stringify(
    url.endsWith('/mfa/factors') ? [{ factor_ref: '1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d' }] :
      isStatusUrl(url) ? statusBodyOf({ userId: ME, tenantId: null, role: 'school_admin', mustChangePassword: false }, 'b'.repeat(43)) :
        { purpose: 'ROLE_GRANT', expires_at: '2026-12-23T12:15:00Z' }), { status: 200 }));
  signIn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  setCsrfProof(null);
});

describe('FR-095 to FR-097 named permissions', () => {
  it('is reached from the School access entry and grants and withdraws one permission by picking', async () => {
    expect(await sidebarEntries()).toContainEqual({ label: 'School access', href: SCREEN });
    cleanup();
    __resetProjectionStoreForTests();
    post.mockReset();
    signIn();
    post.mockImplementationOnce(() => Promise.reject(refusal('AUTH.ELEVATION.REQUIRED', 403)));
    openScreen();

    fireEvent.click(await screen.findByRole('tab', { name: 'Named permissions' }, PAGE_LOAD));
    await pick(/Person/, 'Amina Staff');
    await pick(/Permission/, 'View departments');
    fireEvent.change(screen.getByLabelText(/Until/), { target: { value: inDays(30) } });
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Head of the library' } });
    fireEvent.click(screen.getByRole('button', { name: 'Grant permission' }));
    await confirmStepUp();

    expect(await screen.findByText('Permission granted.', {}, PAGE_LOAD)).toBeInTheDocument();
    expect(post.mock.calls).toHaveLength(2);
    const [url, body, config] = post.mock.calls[1];
    expect(url).toBe(BASE);
    expect(body).toMatchObject({ capability: 'department.read', person_id: PERSON, reason: 'Head of the library' });
    expect(body.effective_to.startsWith(inDays(30).slice(0, 7))).toBe(true);
    expect(body).not.toHaveProperty('effective_from');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(post.mock.calls[0]).toEqual(post.mock.calls[1]);

    const table = screen.getByRole('table', { name: 'Named permissions' });
    const row = await within(table).findByRole('row', { name: /Amina Staff/ }, PAGE_LOAD);
    expect(row).toHaveTextContent('View departments');
    fireEvent.click(within(row).getByRole('button', { name: 'Withdraw' }));
    fireEvent.change(await screen.findByLabelText(/Why is it withdrawn/), { target: { value: 'Moved away' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' }));

    expect(await screen.findByText('Permission withdrawn.', {}, PAGE_LOAD)).toBeInTheDocument();
    expect(post.mock.calls[2][0]).toBe(`${BASE}/grant-1/withdrawals`);
    await waitFor(() => expect(within(table).getByRole('row', { name: /Amina Staff/ })).toHaveTextContent('Withdrawn'), PAGE_LOAD);
  }, SLOW);

  it('ends a grant at the exact instant the administrator appointment ends, not later that day', async () => {
    appointmentEnd = `${inDays(10)}T10:00:00.000Z`;
    openScreen();
    fireEvent.click(await screen.findByRole('tab', { name: 'Named permissions' }, PAGE_LOAD));
    await pick(/Person/, 'Amina Staff');
    await pick(/Permission/, 'View departments');
    expect(screen.getByLabelText(/Until/)).toHaveAttribute('max', inDays(10));
    expect(screen.getByText(`At the latest ${inDays(10)} 10:00 UTC, when your appointment ends`)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Until/), { target: { value: inDays(10) } });
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Cover until my term ends' } });
    fireEvent.click(screen.getByRole('button', { name: 'Grant permission' }));

    expect(await screen.findByText('Permission granted.', {}, PAGE_LOAD)).toBeInTheDocument();
    expect(post.mock.calls[0][1].effective_to).toBe(appointmentEnd);
  }, SLOW);

  it('offers no end date past a year and shows what a permission needs', async () => {
    openScreen();
    fireEvent.click(await screen.findByRole('tab', { name: 'Named permissions' }, PAGE_LOAD));
    await pick(/Permission/, 'Prepare payroll runs');

    expect(screen.getByLabelText(/Until/)).toHaveAttribute('max', inDays(365));
    expect(screen.getByText(/second sign-in factor/)).toBeInTheDocument();
    expect(screen.getByText(/Approve payroll runs prepared by someone else/)).toBeInTheDocument();
  }, SLOW);

  it('says the lists are not available when the release does not offer them', async () => {
    releaseDisabled = true;
    openScreen();
    fireEvent.click(await screen.findByRole('tab', { name: 'Named permissions' }, PAGE_LOAD));

    expect(await screen.findByText(/not available/i, {}, PAGE_LOAD)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Grant permission' })).toBeNull();
  }, SLOW);

  it('shows no Named permissions tab to someone who is not the administrator of this school', async () => {
    ownRole = 'platform_operator';
    openScreen();

    expect(await screen.findByRole('heading', { level: 1 }, PAGE_LOAD)).toBeInTheDocument();
    await waitFor(() => expect(get).toHaveBeenCalledWith('/access/role-grants', expect.anything()), PAGE_LOAD);
    expect(screen.queryByRole('tab', { name: 'Named permissions' })).toBeNull();
    expect(get).not.toHaveBeenCalledWith(`${BASE}/grants`, expect.anything());
  }, SLOW);
});
