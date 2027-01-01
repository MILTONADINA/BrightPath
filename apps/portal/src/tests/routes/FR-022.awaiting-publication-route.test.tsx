/**
 * Feature 01 FR-022 (FR-022-AC-002 and AC-003): a first publication through the
 * routed screen `/grades/manager` with no id typed. Route, guard, capability
 * projection, page, panel and dialog are real; only the network and the
 * signed-in session are stand-ins. The session admits the publish duty alone,
 * so any history read would be a failure.
 */
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';

const { get, post, session } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  session: { auth: {} as Record<string, unknown> },
}));

vi.mock('@/lib/api/backend-api-client', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  backendApi: { get, post, put: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => session.auth }));
vi.mock('@/hooks/useEntitlements', () => ({ useEntitlements: () => ({ hasFeature: async () => true }) }));
vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: async () => {} }));

import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { sharedRoutes } from '@/routes/shared.routes';
import { emittable } from '@/tests/support/capability-stand-in';

const BASE = '/academic-publication/grades';
const LIST = `${BASE}/awaiting-publication`;
const PUBLISH = 'BP-GRADE-PUBLISH-001';
const PAGE_LOAD = { timeout: 15_000 };
const SLOW = 30_000;

function item(n: number, assessment: string, value: string | null = '70') {
  return {
    assessment_name: assessment,
    subject_name: 'Mathematics',
    learner_name: `Learner ${n}`,
    version: {
      id: `version-${n}`, assessment_id: `assessment-${n}`, learner_id: `learner-${n}`, version: 3,
      state: 'APPROVED', source: 'REVIEW', value, value_status: value === null ? 'NOT_ENTERED' : 'ENTERED',
      max_value: '100', base_version: 2, supersedes_version_id: null, correction_of_version_id: null,
      appeal_id: null, reason: null, acted_by: 'staff-1', acted_at: '2026-12-20T09:00:00.000Z',
    },
  };
}

let waiting: Array<ReturnType<typeof item>> = [];
let listAnswer: (cursor?: string) => Promise<unknown>;

const page = (items: unknown[], next: string | null = null) =>
  Promise.resolve({ data: { items, pagination: 'LIVE_KEYSET', next_cursor: next } });

function failure(status: number, code: string) {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('failed', 'ERR_BAD_RESPONSE', config, {}, {
    status, statusText: 'x', headers: {}, config, data: { error: { code, message: 'failed' } },
  });
}

function signIn(operations: string[], roles: string[] = []) {
  session.auth = {
    user: { id: 'publisher' },
    profile: { id: 'publisher', tenant_id: 'tenant-1', full_name: 'Test User' },
    roles: roles.map((role) => ({ role })),
    hasRole: (role: string) => roles.includes(role),
    isLoading: false,
    getCurrentOrganizationId: () => 'school-1',
  };
  get.mockImplementation((url: string, config?: { params?: { cursor?: string; limit?: number } }) => {
    if (url === '/me/capabilities') {
      return Promise.resolve({ data: {
        release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
        items: [...emittable(operations)].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
        meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
      } });
    }
    if (url === '/assessments') return Promise.resolve({ data: [] });
    if (url === LIST) return listAnswer(config?.params?.cursor);
    return Promise.reject(new Error(`unexpected read ${url}`));
  });
  post.mockImplementation((url: string) => {
    const hit = waiting.find((row) => url === `${BASE}/${row.version.id}/publication`);
    if (!hit) return Promise.reject(new Error(`unexpected write ${url}`));
    waiting = waiting.filter((row) => row !== hit);
    return Promise.resolve({ data: { ...hit.version, id: 'published', version: 4, state: 'PUBLISHED' } });
  });
}

function openScreen(warm = false) {
  const route = sharedRoutes.find((candidate) => candidate.path === '/grades/manager');
  const element = route?.children?.[0].element as ReactElement;
  const router = createMemoryRouter([{ path: '/grades/manager', element }], {
    initialEntries: ['/grades/manager'],
  });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, ...(warm ? { staleTime: Infinity, refetchOnMount: false } : {}) } } })}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

async function openSection() {
  openScreen();
  fireEvent.click(await screen.findByRole('tab', { name: 'Awaiting publication' }, PAGE_LOAD));
}

const listReads = () => get.mock.calls.filter(([url]) => url === LIST);

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  __resetProjectionStoreForTests();
  waiting = [item(1, 'Midterm'), item(2, 'CAT 1', null)];
  listAnswer = () => page([...waiting]);
});
afterEach(() => {
  onlineManager.setOnline(true);
  cleanup();
});

describe('BP-GRADE-PUBLISH-001 FR-022 first publication through /grades/manager', () => {
  it('AC2 shows an approval on returning to the previously empty awaiting tab', async () => {
    signIn([PUBLISH]);
    waiting = [];
    openScreen(true);
    const tab = await screen.findByRole('tab', { name: 'Awaiting publication' }, PAGE_LOAD);
    fireEvent.click(tab);
    expect(await screen.findByText(/No approved grade/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Assessments' }));
    await waitFor(() => expect(screen.queryByText(/No approved grade/)).toBeNull());
    waiting = [item(1, 'Midterm')];
    fireEvent.click(tab);
    expect(await screen.findByTestId('awaiting-row-version-1')).toHaveTextContent('Midterm');
    expect(listReads()).toHaveLength(2);
  }, SLOW);

  it('publishes the chosen approved version with no typed id and no history read', async () => {
    signIn([PUBLISH]);
    await openSection();

    const row = await screen.findByTestId('awaiting-row-version-1');
    expect(row).toHaveTextContent('Midterm');
    expect(row).toHaveTextContent('Mathematics');
    expect(row).toHaveTextContent('Learner 1');
    expect(row).not.toHaveTextContent('learner-1');
    expect(row).toHaveTextContent('70 / 100');
    expect(screen.getByTestId('awaiting-row-version-2')).toHaveTextContent('Not entered');
    expect(listReads()[0][1]).toEqual({ params: { limit: 50 } });
    expect(screen.queryByRole('textbox')).toBeNull();

    fireEvent.click(within(row).getByRole('button', { name: 'Publish Midterm for learner Learner 1' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByTestId('publish-audience')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Publish to authorized staff' }));

    await waitFor(() => expect(screen.queryByTestId('awaiting-row-version-1')).toBeNull());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('awaiting-row-version-2')).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    const [url, body] = post.mock.calls[0];
    expect(url).toBe(`${BASE}/version-1/publication`);
    expect(body).toEqual({ intent_id: expect.any(String), audience: 'AUTHORIZED_STAFF' });
    expect(get.mock.calls.some(([read]) => String(read).includes('/history/'))).toBe(false);
  }, SLOW);

  it('offers further pages with the server cursor', async () => {
    listAnswer = (cursor) => (cursor ? page([waiting[1]]) : page([waiting[0]], 'version-1'));
    signIn([PUBLISH]);
    await openSection();

    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByTestId('awaiting-row-version-2')).toBeInTheDocument();
    expect(screen.getByTestId('awaiting-row-version-1')).toBeInTheDocument();
  }, SLOW);

  it('says when nothing is waiting', async () => {
    listAnswer = () => page([]);
    signIn([PUBLISH]);
    await openSection();

    expect(await screen.findByText('No approved grade is waiting for publication.')).toBeInTheDocument();
  }, SLOW);

  it('shows a failed read with a retry, never as none', async () => {
    listAnswer = () => Promise.reject(failure(500, 'SYSTEM.INTERNAL'));
    signIn([PUBLISH]);
    await openSection();

    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.queryByText('No approved grade is waiting for publication.')).toBeNull();
    listAnswer = () => page([...waiting]);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByTestId('awaiting-row-version-1')).toBeInTheDocument();
  }, SLOW);

  it('shows a paused read as not loaded', async () => {
    signIn([PUBLISH]);
    openScreen();
    const tab = await screen.findByRole('tab', { name: 'Awaiting publication' }, PAGE_LOAD);
    onlineManager.setOnline(false);
    fireEvent.click(tab);

    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.queryByText('No approved grade is waiting for publication.')).toBeNull();
  }, SLOW);

  it('says when the release does not offer the read', async () => {
    listAnswer = () => Promise.reject(failure(404, 'RELEASE.OPERATION.DISABLED'));
    signIn([PUBLISH]);
    await openSection();

    expect(await screen.findByText("This is not available in your school's release.")).toBeInTheDocument();
  }, SLOW);

  it('offers no section and reads nothing without the publish duty', async () => {
    // A role label opens the screen; the section still follows the operation.
    signIn(['BP-GRADE-APPROVE-001'], ['admin']);
    openScreen();

    // "Submitted grades" appears only once the projection has answered.
    await screen.findByRole('tab', { name: 'Submitted grades' }, PAGE_LOAD);
    expect(screen.queryByRole('tab', { name: 'Awaiting publication' })).toBeNull();
    expect(listReads()).toHaveLength(0);
  }, SLOW);
});
