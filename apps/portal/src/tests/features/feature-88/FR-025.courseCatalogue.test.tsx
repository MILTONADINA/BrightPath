/**
 * Feature 88 FR-025: the course catalogue screen. The real root guard, route
 * guard, sidebar, capability hook and page; only the signed-in user and the
 * transport are stubbed. The generated emittable-id list does not yet carry the
 * named school grants, so GET /me/capabilities is answered here directly.
 */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'person-1' },
    profile: { id: 'person-1', tenant_id: '00000000-0000-4000-8000-000000000001', school_id: null },
    roles: [],
    grantSchools: ['00000000-0000-4000-8000-000000000002'],
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
    getCurrentTenantId: () => '00000000-0000-4000-8000-000000000001',
    refreshUserData: async () => undefined,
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
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: state.get, post: state.post, put: state.put } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: state.get, post: state.post, put: state.put } }));

import { ProtectedRoute } from '@/components/ProtectedRoute';
import { RBACRoute } from '@/components/RBACRoute';
import { AppSidebar } from '@/components/layout/AppSidebar';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import CourseCataloguePage from '@/pages/university/course-catalogue/CourseCataloguePage';
import AcademicStructurePage from '@/pages/university/AcademicStructurePage';

const DRAFT = 'university.course.draft';
const PUBLISH = 'university.course.publish';
const HREF = '/university/course-catalogue';
const STRUCTURE = '/university/academic-structure';
const BASE = '/university/course-catalogue';

const course = {
  id: 'course-1', department_id: 'dept-1', code: 'CSC101', name: 'Programming', description: null,
  credits: 4, lecture_hours: 30, lab_hours: 10, tutorial_hours: 0, state: 'published', version: 1,
};
const draft = (over: Record<string, unknown>) => ({
  id: 'draft-1', course_id: 'course-2', department_id: 'dept-1', version: 1, state: 'draft',
  revision: 3, code: 'CSC202', name: 'Databases', description: null, credits: 3,
  lecture_hours: 0, lab_hours: 0, tutorial_hours: 0, written_by_me: false, ...over,
});

let drafts: unknown[] = [];
let coursesFailure: unknown = null;

function serves(grants: string[]) {
  state.get.mockImplementation(async (url: string, config?: { params?: { kind?: string } }) => {
    if (url.startsWith('/university/structure/')) {
      const items = config?.params?.kind === 'schools' ? [{ id: 'school-1', name: 'North' }] : [];
      return { data: { items, pageInfo: { hasMore: false, nextCursor: null, total: items.length } } };
    }
    if (url === '/me/capabilities') {
      return {
        data: {
          release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
          items: grants.map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      };
    }
    if (url === `${BASE}/courses`) {
      if (coursesFailure) throw coursesFailure;
      return { data: { items: [course], next_cursor: null, counts: { published: 1, drafts: drafts.length, retired: 2 } } };
    }
    if (url === `${BASE}/drafts`) return { data: { items: drafts, next_cursor: null } };
    if (url === `${BASE}/departments`) {
      return { data: { items: [{ id: 'dept-1', code: 'CS', name: 'Computer Science' }], next_cursor: null } };
    }
    return { data: { data: [], items: [], next_cursor: null } };
  });
}

function Shell() {
  return (<><AppSidebar /><Outlet /></>);
}

function open(path = HREF) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route element={<Shell />}>
              <Route path={HREF} element={<RBACRoute path={HREF}><CourseCataloguePage /></RBACRoute>} />
              <Route path={STRUCTURE} element={<RBACRoute path={STRUCTURE}><AcademicStructurePage /></RBACRoute>} />
            </Route>
          </Route>
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label, { exact: false }), { target: { value } });

beforeEach(() => {
  __resetProjectionStoreForTests();
  drafts = [];
  coursesFailure = null;
  state.get.mockReset();
  state.post.mockReset();
  state.put.mockReset();
  state.post.mockResolvedValue({ data: draft({}) });
});

const answered = (status: number, data: unknown = {}) =>
  Object.assign(new Error('Request failed'), { isAxiosError: true, response: { status, data } });
const lost = Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' });

describe('FR-025 the menu entry', () => {
  // G5.2 / INV-VERIFY-191: distinguish refusal from an unconfirmed save.
  it.each([answered(503), answered(408), lost,
    answered(409, { error: { code: 'FACULTY_EXISTS', message: 'Code already used' } }),
  ])('AC13 opens academic structure and keeps a refused or uncertain intent: %#', async failure => {
    state.post.mockRejectedValueOnce(failure);
    serves(['academic.structure.manage']);
    open(STRUCTURE);
    expect(await screen.findByRole('link', { name: 'Academic structure' })).toHaveAttribute('href', STRUCTURE);
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'School' }));
    fireEvent.click(await screen.findByRole('option', { name: 'North' }));
    fill('Faculty name', 'Science');
    fill('Faculty code', 'SCI');
    fireEvent.click(screen.getByRole('button', { name: 'Create faculty' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledWith('/university/faculties', {
      organization_id: 'school-1', faculty_name: 'Science', faculty_code: 'SCI',
    }, { headers: { 'Idempotency-Key': expect.any(String) } }));
    const refusal = 'response' in failure && failure.response.status === 409;
    expect(await screen.findByText(refusal ? 'Code already used' : /It may have been saved/)).toBeInTheDocument();
    const button = screen.getByRole('button', { name: 'Create faculty' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(2));
    expect(state.post.mock.calls[1]).toEqual(state.post.mock.calls[0]);
  });

  it.each([DRAFT, PUBLISH])('a person who holds only %s follows the menu to the catalogue', async (grant) => {
    serves([grant]);
    open();
    expect(await screen.findByRole('link', { name: 'Course catalogue' })).toHaveAttribute('href', HREF);
    expect(await screen.findByRole('heading', { level: 1, name: 'Course catalogue' })).toBeInTheDocument();
    expect(await screen.findByText('Published courses: 1')).toBeInTheDocument();
    expect(screen.getByText('Retired: 2')).toBeInTheDocument();
  });

  it('a person without a course grant has no entry and no page', async () => {
    serves(['BP-GRANT-ISSUE-001']);
    open();
    await waitFor(() => expect(state.get).toHaveBeenCalledWith('/me/capabilities', expect.anything()));
    expect(screen.queryByRole('link', { name: 'Course catalogue' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Course catalogue' })).not.toBeInTheDocument();
  });
});

describe('FR-025 the drafter', () => {
  it('drafts a course in a department chosen from the list, and cannot publish or retire', async () => {
    drafts = [draft({ written_by_me: true })];
    serves([DRAFT]);
    open();
    await screen.findByRole('option', { name: 'CS Computer Science' });
    fill('Department', 'dept-1');
    fill('Course code', 'CSC303');
    fill('Course name', 'Networks');
    fill('Credits', '4');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    const [url, body] = state.post.mock.calls[0];
    expect(url).toBe(`${BASE}/drafts`);
    expect(body).toMatchObject({ department_id: 'dept-1', code: 'CSC303', name: 'Networks', credits: 4 });
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.queryByRole('button', { name: /^Publish/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Retire/ })).not.toBeInTheDocument();
  });

  it('discards their own draft of a new course, and no other draft', async () => {
    drafts = [
      draft({ written_by_me: true, can_discard: true }),
      draft({ id: 'draft-4', code: 'CSC404', written_by_me: true, can_discard: false }),
      draft({ id: 'draft-2', code: 'CSC101', version: 2, written_by_me: true }),
      draft({ id: 'draft-3', code: 'CSC303' }),
    ];
    state.post.mockResolvedValue({ data: { id: 'draft-1', state: 'discarded' } });
    serves([DRAFT]);
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Discard draft CSC202' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    expect(state.post.mock.calls[0][0]).toBe(`${BASE}/drafts/draft-1/discard`);
    expect(screen.getAllByRole('button', { name: /^Discard draft/ })).toHaveLength(1);
  });

  it('edits an open draft at the revision it read, and drafts a new version of a published course', async () => {
    drafts = [draft({})];
    state.put.mockResolvedValue({ data: draft({ revision: 4 }) });
    serves([DRAFT]);
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit draft CSC202' }));
    fill('Course name', 'Database Systems');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(state.put).toHaveBeenCalledTimes(1));
    expect(state.put.mock.calls[0][0]).toBe(`${BASE}/drafts/draft-1`);
    expect(state.put.mock.calls[0][1]).toMatchObject({ expected_revision: 3, name: 'Database Systems' });

    fireEvent.click(await screen.findByRole('button', { name: 'New version of CSC101' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledTimes(1));
    expect(state.post.mock.calls[0][1]).toMatchObject({ course_id: 'course-1', code: 'CSC101' });
  });
});

describe('FR-025 the publisher', () => {
  it('publishes another person\'s draft, not their own, and retires after confirming', async () => {
    drafts = [draft({}), draft({ id: 'draft-2', code: 'CSC203', written_by_me: true })];
    serves([PUBLISH]);
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Publish CSC202' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledWith(`${BASE}/drafts/draft-1/publish`, { expected_revision: 3 }, { headers: { 'Idempotency-Key': expect.any(String) } }));
    expect(screen.queryByRole('button', { name: 'Publish CSC203' })).not.toBeInTheDocument();
    expect(screen.getByText('You wrote this draft. Another person publishes it.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save draft' })).not.toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: 'Retire CSC101' }));
    const dialog = await screen.findByRole('dialog');
    expect(state.post).toHaveBeenCalledTimes(1);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Retire course' }));
    await waitFor(() => expect(state.post).toHaveBeenCalledWith(`${BASE}/courses/course-1/retire`, {}, { headers: { 'Idempotency-Key': expect.any(String) } }));
  });

  it('shows why a write was refused', async () => {
    drafts = [draft({})];
    state.post.mockRejectedValue({
      isAxiosError: true, message: 'Request failed',
      response: { status: 409, data: { error: { code: 'COURSE_CODE_IN_USE', message: 'A live course or open draft of this school already has this code' } } },
    });
    serves([PUBLISH]);
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Publish CSC202' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already has this code');
  });
});

describe('FR-025 a failed read', () => {
  it('is never shown as none or zero, and can be retried', async () => {
    coursesFailure = new Error('down');
    serves([DRAFT]);
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText(/Published courses:/)).not.toBeInTheDocument();
    coursesFailure = null;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Published courses: 1')).toBeInTheDocument();
  });

  it('says the release does not include it', async () => {
    coursesFailure = {
      isAxiosError: true, message: 'Request failed',
      response: { status: 403, data: { error: { code: 'RELEASE.OPERATION.DISABLED', message: 'no' } } },
    };
    serves([DRAFT]);
    open();
    expect(await screen.findByText("This is not available in your school's release.")).toBeInTheDocument();
  });
});
