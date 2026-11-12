/**
 * FR-009 (BP-UX-SURFACE-AUTHORITY-001): navigation is the intersection of
 * artifact-published operations and the principal's live capabilities, read
 * from GET /me/capabilities through backendApi. Hidden-but-reachable is not
 * the model: an entry is absent unless its operation is admitted, and every
 * loading-failed, unavailable or stale projection fails closed.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DashboardIcon from '@mui/icons-material/Dashboard';
import PeopleIcon from '@mui/icons-material/People';
import { backendApi } from '@/lib/backend-api';
import {
  CAPABILITY_PROJECTION_PATH,
  fetchCapabilityProjection,
  PROJECTION_MAX_PAGES,
  type ProjectionHttp,
} from './capabilityProjectionClient';
import { filterNavigation } from './filterNavigation';
import { __resetProjectionStoreForTests } from './capabilityProjectionStore';
import { AppSidebar } from '@/components/layout/AppSidebar';

vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'user-1', tenant_id: 'tenant-1' }, roles: [{ role: 'school_admin' }] }),
}));
vi.mock('@/hooks/useMobile', () => ({ useIsMobile: () => false }));
vi.mock('@/hooks/useRoleNavigation', () => ({
  useRoleNavigation: () => ({
    primaryRole: 'school_admin',
    navigationItems: [
      { label: 'Students', href: '/students', icon: PeopleIcon, operationId: 'students.list' },
      { label: 'Reports', href: '/reports', icon: DashboardIcon, operationId: 'reports.generate' },
      { label: 'Unbound', href: '/unbound', icon: DashboardIcon },
    ],
  }),
}));

const page = (ids: string[], meta: Partial<{ has_more: boolean; next_cursor: string | null; complete: boolean }> = {}) => ({
  release_state: 'ADMITTED',
  reason_code: 'admitted',
  surface: 'portal',
  items: ids.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
  meta: { limit: 100, has_more: false, next_cursor: null, complete: true, ...meta },
});

const httpOf = (...responses: Array<unknown | Error>): ProjectionHttp & { get: ReturnType<typeof vi.fn> } => {
  const get = vi.fn();
  for (const r of responses) {
    if (r instanceof Error) get.mockRejectedValueOnce(r);
    else get.mockResolvedValueOnce({ data: r });
  }
  return { get };
};

const axiosError = (data: unknown) => Object.assign(new Error('request failed'), { response: { status: 503, data } });

describe('FR-009 projection client', () => {
  it('requests the portal surface at the DTO page maximum', async () => {
    const http = httpOf(page(['students.list']));
    await fetchCapabilityProjection(http);
    expect(http.get).toHaveBeenCalledWith(CAPABILITY_PROJECTION_PATH, { params: { surface: 'portal', limit: 100 } });
  });

  it('walks every page and admits only ADMITTED items', async () => {
    const first = page(['a.op'], { has_more: true, next_cursor: 'a.op', complete: false });
    const second = page(['b.op']);
    second.items.push({ operation_id: 'c.op', release_state: 'DISABLED' as 'ADMITTED', reason_code: 'x' });
    const http = httpOf(first, second);
    const result = await fetchCapabilityProjection(http);
    expect(http.get).toHaveBeenLastCalledWith(CAPABILITY_PROJECTION_PATH, {
      params: { surface: 'portal', limit: 100, after: 'a.op' },
    });
    expect(result.status).toBe('ready');
    if (result.status === 'ready') expect([...result.admitted].sort()).toEqual(['a.op', 'b.op']);
  });

  it('maps a 200 AUTHORITY_UNAVAILABLE projection to the disabled explanation, not an error retry', async () => {
    const body = { ...page([]), release_state: 'AUTHORITY_UNAVAILABLE', reason_code: 'release_authority_unavailable' };
    const result = await fetchCapabilityProjection(httpOf(body));
    expect(result.status).toBe('unavailable');
    if (result.status === 'unavailable') {
      expect(result.failure).toBe('release_unavailable');
      expect(result.view.state).toBe('disabled');
      expect(result.view.allowsRepeat).toBe(false);
    }
  });

  it.each([
    ['nested envelope RELEASE_AUTHORITY_UNAVAILABLE', { success: false, data: null, error: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } }],
    ['flat RELEASE.OPERATION.DISABLED', { statusCode: 404, error: 'Not Found', code: 'RELEASE.OPERATION.DISABLED' }],
  ])('maps %s to disabled by code', async (_name, data) => {
    const result = await fetchCapabilityProjection(httpOf(axiosError(data)));
    expect(result.status === 'unavailable' && result.view.state).toBe('disabled');
  });

  it.each([
    ['transport failure', new Error('Network Error')],
    ['unknown server error', axiosError({ error: { code: 'INTERNAL.SERVER.ERROR' } })],
  ])('fails closed on %s', async (_name, err) => {
    const result = await fetchCapabilityProjection(httpOf(err));
    expect(result.status).toBe('unavailable');
    if (result.status === 'unavailable') expect(result.view.state).toBe('error');
  });

  it('never uses a partial set: incomplete, cursor loop, malformed and page-cap overflow admit nothing', async () => {
    const incomplete = await fetchCapabilityProjection(httpOf(page(['a'], { complete: false })));
    const noCursor = await fetchCapabilityProjection(httpOf(page(['a'], { has_more: true, next_cursor: null })));
    const malformed = await fetchCapabilityProjection(httpOf({ items: 'x' }));
    const looping = Array.from({ length: PROJECTION_MAX_PAGES }, (_, i) =>
      page([`op${i}`], { has_more: true, next_cursor: `c${i}`, complete: false }),
    );
    const overflow = await fetchCapabilityProjection(httpOf(...looping));
    for (const r of [incomplete, noCursor, malformed, overflow]) expect(r.status).toBe('unavailable');
  });
});

describe('FR-009 filterNavigation', () => {
  const items = [
    { href: '/students', operationId: 'students.list' },
    { href: '/reports', operationId: 'reports.generate' },
    { href: '/unbound' },
  ];

  it('returns only entries whose atomic operation is admitted', () => {
    const result = filterNavigation(items, { status: 'ready', admitted: new Set(['students.list']), fetchedAtMs: 1_000 }, { nowMs: 2_000 });
    expect(result.items.map((i) => i.href)).toEqual(['/students']);
    expect(result.notice).toBeNull();
  });

  it('is empty with an explanation while loading', () => {
    const result = filterNavigation(items, { status: 'loading' });
    expect(result.items).toEqual([]);
    expect(result.notice?.state).toBe('loading');
  });
});

describe('FR-009 AppSidebar', () => {
  beforeEach(() => {
    __resetProjectionStoreForTests();
    vi.mocked(backendApi.get).mockReset();
  });

  it('renders only admitted entries even though the role navigation offered more', async () => {
    vi.mocked(backendApi.get).mockResolvedValue({ data: page(['students.list']) } as never);
    render(
      <MemoryRouter>
        <AppSidebar />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByRole('link', { name: 'Students' })).toBeInTheDocument());
    expect(screen.queryByRole('link', { name: 'Reports' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Unbound' })).toBeNull();
  });

  it('renders no entries and the release explanation when the authority is unavailable', async () => {
    vi.mocked(backendApi.get).mockResolvedValue({
      data: { ...page([]), release_state: 'AUTHORITY_UNAVAILABLE', reason_code: 'release_authority_unavailable' },
    } as never);
    render(
      <MemoryRouter>
        <AppSidebar />
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByTestId('capability-navigation-notice')).toHaveAttribute('data-state', 'disabled'),
    );
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(screen.queryByText(/assign roles/i)).toBeNull();
  });
});
