/**
 * B1229-AC3, AC4, AC5 (feature 31 FR-005.b): the calendar, cohort and
 * assignment screens choose every record from a list the server answers, and
 * send the id of that answer. No id is typed.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { axe, toHaveNoViolations } from 'jest-axe';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), request: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => '5e1f0000-0000-4000-8000-000000000009' }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: () => true,
  // The page also mounts the enrolment section, which stays hidden while the projection loads.
  useCapabilityProjection: () => ({ status: 'loading' }),
}));

import CalendarVersionsPage from './CalendarVersionsPage';
import CohortVersionsPage from './CohortVersionsPage';
import StaffAssignmentsPage from './StaffAssignmentsPage';

expect.extend(toHaveNoViolations);

const YEAR = '7b000000-0000-4000-8000-000000000001';
const CALENDAR = '7a000000-0000-4000-8000-000000000001';
const NEXT_CALENDAR = '7a000000-0000-4000-8000-000000000002';
const COHORT = '7c000000-0000-4000-8000-000000000001';
const NEXT_COHORT = '7c000000-0000-4000-8000-000000000002';
const STAFF = '5e1f000f-0000-4000-8000-000000000003';
const DAY = { start_date: '2027-01-01', end_date: '2027-12-31' };

const page = (data: unknown[], nextCursor: string | null = null) => ({
  data: { success: true, data: { data, meta: { limit: 25, hasMore: nextCursor !== null, nextCursor } } },
});
const year = (id: string, name: string, calendar: string | null) => ({
  id, name, ...DAY, published_calendar: calendar ? { id: calendar, version_no: 2 } : null,
});
const cohort = (id: string, name: string) => ({
  id, cohort_key: `${id.slice(0, -2)}aa`, version_no: 1, calendar_version_id: CALENDAR, name,
  level_code: 'G7', capacity: 30, status: 'published', published_at: '2026-11-26T09:00:00.000Z',
});
const assignment = {
  id: '7d000000-0000-4000-8000-000000000001', assignment_key: '7d000000-0000-4000-8000-0000000000aa',
  version_no: 1, staff_id: STAFF, cohort_version_id: COHORT, subject_code: 'MATH',
  effective_from: '2027-01-06', effective_to: null, status: 'published', published_at: '2026-11-26T09:00:00.000Z',
};

type Answer = (cursor?: string) => Promise<unknown>;
let answers: Record<string, Answer>;
const always = (value: unknown): Answer => () => Promise.resolve(value);

function mount(screenElement: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{screenElement}</QueryClientProvider>);
}

async function choose(user: ReturnType<typeof userEvent.setup>, field: string | RegExp, option: string | RegExp) {
  await user.click(await screen.findByRole('combobox', { name: field }));
  await user.click(await screen.findByRole('option', { name: option }));
}

beforeEach(() => {
  vi.clearAllMocks();
  answers = {
    '/academic/calendar-years': always(page([year(YEAR, '2027', CALENDAR), year(NEXT_CALENDAR, '2028', null)])),
    '/academic/assignments/staff-choices': always(page([{ id: STAFF, staff_number: 'S-1', name: 'Amina Otieno' }])),
    '/academic/cohorts': always(page([cohort(COHORT, 'Grade 7 East'), cohort(NEXT_COHORT, 'Grade 7 West')])),
    '/academic/assignments': always(page([])),
    '/academic/class-teachers': always(page([])),
    '/academic/calendars': always(page([])),
    '/academic/level-structures/in-force': always({
      data: { success: true, data: { on_date: '2027-01-04', version: { levels: [{ code: 'G7', name: 'Grade 7', ordinal: 1 }] } } },
    }),
  };
  api.get.mockImplementation((url: string, config?: { params?: { cursor?: string } }) =>
    answers[url](config?.params?.cursor));
});

describe('B1229-AC3 calendar screen', () => {
  it('B1229-AC3: chooses the academic year by name and reads its versions by the server id', async () => {
    const user = userEvent.setup();
    const { container } = mount(<CalendarVersionsPage />);
    await choose(user, 'Academic year', /^2027/);
    await screen.findByText('No calendar versions for this year yet.');
    expect(api.get).toHaveBeenCalledWith('/academic/calendars', { params: { academic_year_id: YEAR, limit: 50 } });
    expect(screen.queryByRole('textbox', { name: /UUID/ })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('B1229-AC3: offers the next page of years', async () => {
    const user = userEvent.setup();
    answers['/academic/calendar-years'] = (cursor) => Promise.resolve(cursor
      ? page([year(NEXT_CALENDAR, '2028', null)])
      : page([year(YEAR, '2027', CALENDAR)], YEAR));
    mount(<CalendarVersionsPage />);
    await user.click(await screen.findByRole('button', { name: 'Show more: Academic year' }));
    await user.click(screen.getByRole('combobox', { name: 'Academic year' }));
    expect(await screen.findByRole('option', { name: /^2028/ })).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith('/academic/calendar-years', { params: { cursor: YEAR } });
  });
});

describe('B1229-AC4 cohort screen', () => {
  it('B1229-AC4: publishes into the chosen published calendar, offering published ones only', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValue({ data: { success: true, data: cohort(COHORT, 'Grade 7 East') } });
    mount(<CohortVersionsPage />);
    await user.click(await screen.findByRole('combobox', { name: 'Published calendar version' }));
    expect(await screen.findAllByRole('option')).toHaveLength(1);
    await user.click(screen.getByRole('option', { name: '2027, calendar version 2' }));
    await user.type(screen.getByLabelText('Cohort name'), 'Grade 7 East');
    await choose(user, 'Grade level', /^Grade 7/);
    await user.type(screen.getByLabelText('Capacity'), '30');
    await user.click(screen.getByRole('button', { name: 'Publish cohort' }));
    await screen.findByText('Cohort Grade 7 East published as version 1.');
    expect(api.post.mock.calls[0][1]).toMatchObject({ calendar_version_id: CALENDAR });
  });

  it('B1229-AC4: a list that could not be read says so, is not shown as empty, and retries', async () => {
    const user = userEvent.setup();
    answers['/academic/calendar-years'] = () => Promise.reject({ response: { status: 500, data: {} } });
    mount(<CohortVersionsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText(/No published calendar/)).not.toBeInTheDocument();
    answers['/academic/calendar-years'] = always(page([year(YEAR, '2027', CALENDAR)]));
    await user.click(screen.getByRole('button', { name: 'Retry: Published calendar version' }));
    await choose(user, 'Published calendar version', '2027, calendar version 2');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('B1229-AC4: a list the release does not offer says so', async () => {
    answers['/academic/calendar-years'] = () => Promise.reject({
      response: { status: 404, data: { error: { code: 'RELEASE.OPERATION.DISABLED' } } },
    });
    mount(<CohortVersionsPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('This is not available in your school’s release.');
  });

  it('B1229-AC4: supersede cohort chooses the calendar version from the server list', async () => {
    const user = userEvent.setup();
    answers['/academic/calendar-years'] = always(page([year(YEAR, '2027', CALENDAR), year(COHORT, '2028', NEXT_CALENDAR)]));
    api.request.mockResolvedValue({ data: { success: true, data: { ...cohort(COHORT, 'Grade 7 East'), version_no: 2 } } });
    mount(<CohortVersionsPage />);
    await user.click(await screen.findByRole('button', { name: 'Supersede cohort Grade 7 East' }));
    const form = screen.getByRole('form', { name: 'Supersede cohort Grade 7 East' });
    await user.click(within(form).getByRole('combobox', { name: 'New calendar version' }));
    await user.click(await screen.findByRole('option', { name: '2028, calendar version 2' }));
    await user.click(within(form).getByRole('button', { name: 'Confirm Supersede cohort Grade 7 East' }));
    await within(form).findByText(/version 2 confirmed/);
    expect(api.request.mock.calls[0][0].data).toMatchObject({ calendar_version_id: NEXT_CALENDAR });
  });
});

describe('B1229-AC5 assignment screen', () => {
  it('B1229-AC5: assigns the chosen staff member to the chosen cohort version', async () => {
    const user = userEvent.setup();
    api.post.mockResolvedValue({ data: { success: true, data: assignment } });
    const { container } = mount(<StaffAssignmentsPage />);
    await choose(user, 'Staff member', 'Amina Otieno (S-1)');
    await choose(user, 'Published cohort version', 'Grade 7 West, level G7, version 1');
    await user.type(screen.getByLabelText('Subject code'), 'MATH');
    await user.type(screen.getByLabelText('First day (YYYY-MM-DD)'), '2027-01-06');
    await user.click(screen.getByRole('button', { name: 'Save assignment' }));
    await screen.findByText(/saved as version 1/);
    expect(api.post.mock.calls[0][1]).toMatchObject({ staff_id: STAFF, cohort_version_id: NEXT_COHORT });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('B1229-AC5: saves nothing until a staff member is chosen', async () => {
    const user = userEvent.setup();
    mount(<StaffAssignmentsPage />);
    await user.click(await screen.findByRole('button', { name: 'Save assignment' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose the staff member.');
    expect(api.post).not.toHaveBeenCalled();
  });

  it('B1229-AC5: supersede assignment chooses the cohort version from the server list', async () => {
    const user = userEvent.setup();
    answers['/academic/assignments'] = always(page([assignment]));
    api.request.mockResolvedValue({ data: { success: true, data: { ...assignment, version_no: 2 } } });
    mount(<StaffAssignmentsPage />);
    await user.click(await screen.findByRole('button', { name: 'Supersede assignment MATH' }));
    const form = screen.getByRole('form', { name: 'Supersede assignment MATH' });
    await user.click(within(form).getByRole('combobox', { name: 'New cohort version' }));
    await user.click(await screen.findByRole('option', { name: 'Grade 7 West, level G7, version 1' }));
    await user.click(within(form).getByRole('button', { name: 'Confirm Supersede assignment MATH' }));
    await within(form).findByText(/version 2 confirmed/);
    expect(api.request.mock.calls[0][0].data).toMatchObject({ cohort_version_id: NEXT_COHORT });
  });
});
