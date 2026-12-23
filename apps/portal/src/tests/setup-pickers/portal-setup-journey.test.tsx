/**
 * Feature 31 FR-001.a, FR-003.a and FR-005.b: a grant-only school
 * administrator sets up a year, a calendar version, a cohort and a teaching
 * assignment from the three routed screens, typing no id. The real route guard,
 * capability hook and projection store; only the signed-in user and the
 * transport are stubbed.
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: transport }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
vi.mock('@/contexts/AuthContext', () => {
  const auth = {
    user: { id: 'administrator-1' },
    profile: { id: 'administrator-1', tenant_id: 'tenant-1' },
    roles: [],
    isLoading: false,
    hasRole: () => false,
    hasAnyRole: () => false,
    getCurrentOrganizationId: () => null,
  };
  return { useAuth: () => auth };
});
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

import { RBACRoute } from '@/components/RBACRoute';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import CalendarVersionsPage from '@/pages/academic/versions/CalendarVersionsPage';
import CohortVersionsPage from '@/pages/academic/versions/CohortVersionsPage';
import StaffAssignmentsPage from '@/pages/academic/versions/StaffAssignmentsPage';
import { ACADEMIC_VERSION_PATHS } from '@/routes/academic-versions.routes';
import { emittable } from '@/tests/support/capability-stand-in';

const YEAR = '10000000-0000-4000-8000-000000000001';
const CALENDAR = '20000000-0000-4000-8000-000000000001';
const COHORT = '30000000-0000-4000-8000-000000000001';
const STAFF = '40000000-0000-4000-8000-000000000001';
const GRANTS = ['BP-ACADEMIC-CALENDAR-001', 'BP-ACADEMIC-COHORT-001', 'BP-ACADEMIC-ASSIGNMENT-001'];

const envelope = <T,>(data: T) => ({ data: { success: true, data } });
const listed = <T,>(data: T[]) => envelope({ data, meta: { limit: 100, hasMore: false, nextCursor: null } });

interface Year { id: string; name: string; start_date: string; end_date: string; is_current: boolean }
interface Term { term_no: number; label: string; starts_on: string; ends_on: string }

/** What the server holds; the lists answer from it, the writes add to it. */
const school = {
  years: [] as Year[],
  calendars: [] as { id: string; academic_year_id: string; version_no: number; status: string; published_at: null; terms: Term[] }[],
  cohorts: [] as Record<string, unknown>[],
  assignments: [] as Record<string, unknown>[],
};

function admits(ids: string[]) {
  transport.get.mockImplementation(async (url: string, config?: { params?: Record<string, string> }) => {
    if (url === '/me/capabilities')
      return {
        data: {
          release_state: 'ADMITTED', reason_code: 'admitted', surface: 'portal',
          items: [...emittable(ids)].map((operation_id) => ({ operation_id, release_state: 'ADMITTED', reason_code: 'admitted' })),
          meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
        },
      };
    if (url === '/academic/calendar-years') return listed(school.years);
    if (url === '/academic/calendars')
      return listed(school.calendars.filter((v) => v.academic_year_id === config?.params?.academic_year_id));
    if (url.endsWith('/validation')) return envelope({ id: CALENDAR, status: 'draft', errors: [] });
    if (url === '/academic/cohorts') return listed(school.cohorts);
    if (url === '/academic/assignments') return listed(school.assignments);
    // Seeded: the staff record is made by the "hire an existing member" piece.
    if (url === '/academic/staff-choices') return listed([{ id: STAFF, display_name: 'Amina Otieno' }]);
    throw new Error(`unexpected GET ${url}`);
  });
  transport.post.mockImplementation(async (url: string, body: Record<string, unknown>) => {
    if (url === '/academic/calendar-years') {
      const year = { id: YEAR, is_current: false, ...(body as { name: string; start_date: string; end_date: string }) };
      school.years.push(year);
      return envelope(year);
    }
    if (url === '/academic/calendars') {
      const draft = {
        id: CALENDAR, academic_year_id: String(body.academic_year_id), version_no: 1,
        status: 'draft', published_at: null, terms: body.terms as Term[],
      };
      school.calendars.push(draft);
      return envelope(draft);
    }
    if (url === `/academic/calendars/${CALENDAR}/publish`) {
      school.calendars[0].status = 'published';
      return envelope(school.calendars[0]);
    }
    if (url === '/academic/cohorts') {
      const cohort = { ...body, id: COHORT, cohort_key: COHORT, version_no: 1, status: 'published' };
      school.cohorts.push(cohort);
      return envelope(cohort);
    }
    if (url === '/academic/assignments') {
      const row = { ...body, id: COHORT, assignment_key: COHORT, version_no: 1, status: 'published' };
      school.assignments.push(row);
      return envelope(row);
    }
    throw new Error(`unexpected POST ${url}`);
  });
}

const PAGES = [
  [ACADEMIC_VERSION_PATHS.calendars, CalendarVersionsPage, 'calendar screen'],
  [ACADEMIC_VERSION_PATHS.cohorts, CohortVersionsPage, 'cohort screen'],
  [ACADEMIC_VERSION_PATHS.assignments, StaffAssignmentsPage, 'assignment screen'],
] as const;

function open(path: string) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <nav>{PAGES.map(([to, , label]) => <Link key={to} to={to}>{label}</Link>)}</nav>
        <Routes>
          {PAGES.map(([to, Page]) => (
            <Route key={to} path={to} element={<RBACRoute path={to}><Page /></RBACRoute>} />
          ))}
          <Route path="*" element={<p>elsewhere</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

type User = ReturnType<typeof userEvent.setup>;

async function choose(user: User, label: string | RegExp, option: RegExp) {
  await user.click(await screen.findByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

const noIdField = () => expect(screen.queryByLabelText(/UUID|\bid\b/i, { selector: 'input,textarea' })).not.toBeInTheDocument();
const postsTo = (url: string) => transport.post.mock.calls.filter(([to]) => to === url).map(([, body]) => body);

beforeEach(() => {
  __resetProjectionStoreForTests();
  transport.get.mockReset();
  transport.post.mockReset();
  school.years = [];
  school.calendars = [];
  school.cohorts = [];
  school.assignments = [];
});

describe('academic set-up by grant, typing no id', () => {
  it('creates a year, publishes a calendar, creates a cohort and assigns a staff member', async () => {
    const user = userEvent.setup();
    admits(GRANTS);
    open(ACADEMIC_VERSION_PATHS.calendars);

    const create = await screen.findByRole('form', { name: 'Create academic year' });
    noIdField();
    await user.type(within(create).getByLabelText('Year name'), '2027');
    await user.type(within(create).getByLabelText('First day (YYYY-MM-DD)'), '2027-01-04');
    await user.type(within(create).getByLabelText('Last day (YYYY-MM-DD)'), '2027-11-26');
    await user.click(within(create).getByRole('button', { name: 'Create year' }));
    await user.type(await screen.findByLabelText(/^Terms, one per line/), 'Term 1, 2027-01-04, 2027-04-02');
    expect(postsTo('/academic/calendar-years')).toEqual([
      { intent_id: expect.any(String), name: '2027', start_date: '2027-01-04', end_date: '2027-11-26' },
    ]);
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    await user.click(await screen.findByRole('button', { name: 'Publish version 1' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Publish' }));
    expect(await screen.findByText(/Version 1 published\./)).toBeInTheDocument();
    expect(postsTo('/academic/calendars')[0]).toMatchObject({ academic_year_id: YEAR });

    await user.click(await screen.findByRole('link', { name: 'cohort screen' }));
    await choose(user, 'Academic year', /^2027/);
    await choose(user, 'Published calendar version', /^Version 1/);
    noIdField();
    await user.type(screen.getByLabelText('Cohort name'), 'Grade 4 East');
    await user.type(screen.getByLabelText('Grade level code'), 'G4');
    await user.type(screen.getByLabelText('Capacity'), '40');
    await user.click(screen.getByRole('button', { name: 'Publish cohort' }));
    await waitFor(() => expect(postsTo('/academic/cohorts')).toHaveLength(1));
    expect(postsTo('/academic/cohorts')[0]).toMatchObject({ calendar_version_id: CALENDAR, name: 'Grade 4 East' });

    await user.click(await screen.findByRole('link', { name: 'assignment screen' }));
    await choose(user, 'Staff member', /Amina Otieno/);
    await choose(user, 'Published cohort version', /^Grade 4 East/);
    noIdField();
    await user.type(screen.getByLabelText('Subject code'), 'MATH');
    await user.type(screen.getByLabelText('First day (YYYY-MM-DD)'), '2027-01-04');
    await user.click(screen.getByRole('button', { name: 'Save assignment' }));
    await waitFor(() => expect(postsTo('/academic/assignments')).toHaveLength(1));
    expect(postsTo('/academic/assignments')[0]).toMatchObject({
      staff_id: STAFF, cohort_version_id: COHORT, subject_code: 'MATH', effective_from: '2027-01-04',
    });
  }, 30_000);

  it('picks an existing year, and keeps the create draft when the server refuses it', async () => {
    const user = userEvent.setup();
    admits(GRANTS);
    school.years = [{ id: YEAR, name: '2026', start_date: '2026-01-05', end_date: '2026-11-27', is_current: true }];
    open(ACADEMIC_VERSION_PATHS.calendars);
    await choose(user, 'Academic year', /^2026/);
    expect(await screen.findByText('No calendar versions for this year yet.')).toBeInTheDocument();

    transport.post.mockRejectedValue({ response: { status: 409, data: { success: false, error: { code: 'ACADEMIC_YEAR_NAME_CONFLICT', message: 'An academic year with this name already exists.' } } } });
    const create = screen.getByRole('form', { name: 'Create academic year' });
    await user.type(within(create).getByLabelText('Year name'), '2026');
    await user.type(within(create).getByLabelText('First day (YYYY-MM-DD)'), '2026-01-05');
    await user.type(within(create).getByLabelText('Last day (YYYY-MM-DD)'), '2026-11-27');
    await user.click(within(create).getByRole('button', { name: 'Create year' }));
    await user.click(await within(create).findByRole('button', { name: 'Create year' }));
    await waitFor(() => expect(postsTo('/academic/calendar-years')).toHaveLength(2));
    const [first, second] = postsTo('/academic/calendar-years') as { intent_id: string }[];
    expect(second.intent_id).toBe(first.intent_id);
    expect(within(create).getByLabelText('Year name')).toHaveValue('2026');
  });

  it('asks for no list its grant does not admit', async () => {
    admits(['BP-ACADEMIC-ASSIGNMENT-001']);
    open(ACADEMIC_VERSION_PATHS.assignments);
    expect(await screen.findByRole('combobox', { name: 'Staff member' })).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Published cohort version' })).not.toBeInTheDocument();
    expect(screen.getByText(/needs the cohort permission/)).toBeInTheDocument();
    expect(transport.get.mock.calls.map(([url]) => url)).not.toContain('/academic/cohorts');
  });

  it('the cohort screen asks for no year or calendar list without the calendar grant', async () => {
    admits(['BP-ACADEMIC-COHORT-001']);
    open(ACADEMIC_VERSION_PATHS.cohorts);
    expect(await screen.findByText(/needs the school calendar permission/)).toBeInTheDocument();
    const asked = transport.get.mock.calls.map(([url]) => url);
    expect(asked).not.toContain('/academic/calendar-years');
    expect(asked).not.toContain('/academic/calendars');
  });
});
