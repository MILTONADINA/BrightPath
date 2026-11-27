/**
 * US-89.4 Create and validate one school-local draft version
 * (BP-TIMETABLE-DRAFT-AC-001, BP-BLUEPRINT-0173-R02-AC-001, BP-BLUEPRINT-0513-R01-AC-001).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get, post, put } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post, put } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));
vi.mock('@/lib/api/scheduling/schedule-options', () => ({
  fetchTimetableOptionClasses: vi.fn(async () => [{ id: 'sec-1', name: 'A', classes: { name: 'Form 1' } }]),
  fetchTimetableOptionSubjects: vi.fn(async () => [{ id: 'sub-1', name: 'Mathematics' }]),
  fetchTimetableOptionTeachers: vi.fn(async () => [{ id: 'st-1', user_id: 'u9', profiles: { full_name: 'A. Mensah' } }]),
}));

import { resetTimetableIntents, type TimetableDraftSlotInput } from '@/hooks/useTimetableDraft';
import { TimetableDraftEditor } from './TimetableDraftEditor';
import { resetWorkingCopies, writeWorkingCopy } from './working-copies';

const DRAFT_ID = '11111111-1111-4111-8111-111111111111';
const baseView = {
  id: DRAFT_ID, name: 'Term 1 timetable', state: 'draft', period_id: 'p1', school_timezone: 'Africa/Nairobi',
  revision: 1, base_version: 6, slot_count: 0, policy_version_id: 'pv1', valid: false, errors: [] as unknown[],
};
const slot = (start: string, end: string): TimetableDraftSlotInput => ({
  class_section_id: 'sec-1', subject_id: 'sub-1', local_day: 1, local_start: start, local_end: end,
  local_date_from: '2026-09-07', local_date_to: '2026-12-11', staff_ids: ['st-1'],
});

function routeGet(draft: unknown) {
  get.mockImplementation(async (url: string) => {
    if (url === `/timetables/drafts/${DRAFT_ID}`) return { data: draft };
    if (url === '/maintenance/facilities') return { data: [{ id: 'room-4', name: 'Room 4' }] };
    throw new Error(`unexpected GET ${url}`);
  });
}

function renderEditor() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TimetableDraftEditor draftId={DRAFT_ID} periods={[{ id: 'p1', name: 'Term 1', start_date: '2026-09-07', end_date: '2026-12-11' }]} />
    </QueryClientProvider>,
  );
}

const publishedRoutes = () =>
  [...get.mock.calls, ...post.mock.calls, ...put.mock.calls].filter(([url]) =>
    /\/timetables\/(current|active|versions|[^/]+\/activate)|\/publish$/.test(String(url)),
  );

describe('US-89.4 create and validate one school-local draft version', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetWorkingCopies();
    resetTimetableIntents();
  });

  it('BP-TIMETABLE-DRAFT-AC-001 collisions and a stale base stay visible without touching the published projection', async () => {
    routeGet(baseView);
    writeWorkingCopy(DRAFT_ID, { slots: [slot('08:00', '08:40'), slot('08:20', '09:00')], syncedRevision: null });
    put.mockResolvedValueOnce({ data: { ...baseView, revision: 2, slot_count: 2 } });
    post.mockResolvedValueOnce({
      data: {
        ...baseView, revision: 2, slot_count: 2, errors: [
          { type: 'teacher_collision', resource_kind: 'staff', resource_id: 'x', slot_no: 1, other_slot_no: 2 },
          { type: 'class_collision', resource_kind: 'cohort', resource_id: 'y', slot_no: 1, other_slot_no: 2 },
          { type: 'room_collision', resource_kind: 'room', resource_id: 'z', slot_no: 1, other_slot_no: 2 },
          { type: 'timezone', reason: 'school_timezone_changed' },
          { type: 'stale_base' },
        ],
      },
    });
    renderEditor();

    expect(await screen.findByText('Times in Africa/Nairobi (school time)')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: /times in Africa\/Nairobi/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect(put.mock.calls[0][1]).toMatchObject({ base_revision: 1, mode: 'replace' });

    await userEvent.click(await screen.findByRole('button', { name: 'Validate draft' }));
    const list = await screen.findByRole('list', { name: 'Validation problems' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    for (const label of ['Teacher clash', 'Class or cohort clash', 'Room clash', 'Timezone', 'Stale base']) {
      expect(within(list).getByText(label)).toBeInTheDocument();
    }
    expect(within(list).getAllByRole('link', { name: 'Go to slot 1' }).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Clash').length).toBe(2);
    expect(publishedRoutes()).toEqual([]);
  });

  it('BP-BLUEPRINT-0173-R02-AC-001 draft errors are exposed and publication stays a deliberate validated step', async () => {
    routeGet({
      ...baseView, slot_count: 2, revision: 3, errors: [
        { type: 'overlapping_terms' },
        { type: 'impossible_local_time', slot_no: 1 },
        { type: 'cross_school', kind: 'room', slot_no: 2 },
        { type: 'published_collision', resource_kind: 'room', resource_id: 'r', slot_no: 2 },
      ],
    });
    writeWorkingCopy(DRAFT_ID, { slots: [slot('02:30', '03:10'), slot('08:00', '08:40')], syncedRevision: 3 });
    renderEditor();

    const list = await screen.findByRole('list', { name: 'Validation problems' });
    expect(within(list).getByText('Overlapping term')).toBeInTheDocument();
    expect(within(list).getByText('Impossible local time')).toBeInTheDocument();
    expect(within(list).getByText('Cross-school reference')).toBeInTheDocument();
    expect(within(list).getByText('Already booked')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish timetable' })).toBeDisabled();
    expect(screen.getByTestId('publish-disabled-reason')).toHaveTextContent('Validation found 4 problems');
    expect(post).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0173-R02-AC-001 unsaved edits require saving and validating again before publish', async () => {
    routeGet({ ...baseView, state: 'validated', valid: true, slot_count: 1, revision: 2 });
    writeWorkingCopy(DRAFT_ID, { slots: [slot('08:00', '08:40'), slot('09:00', '09:40')], syncedRevision: null });
    renderEditor();
    expect(await screen.findByText('Unsaved changes')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish timetable' })).toBeDisabled();
    expect(screen.getByTestId('publish-disabled-reason')).toHaveTextContent('Save your changes and validate again');
    expect(screen.getByRole('button', { name: 'Validate draft' })).toBeDisabled();
  });

  it('BP-BLUEPRINT-0513-R01-AC-001 the draft is read only through the draft operation, independent of view and withdraw', async () => {
    routeGet({ ...baseView, slot_count: 3, revision: 5 });
    renderEditor();
    expect(await screen.findByText(/3 saved slots, but they cannot be listed in this session/)).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Add a slot' })).not.toBeInTheDocument();
    const urls = get.mock.calls.map(([url]) => String(url));
    expect(urls).toContain(`/timetables/drafts/${DRAFT_ID}`);
    expect(urls.every((url) => url.startsWith('/timetables/drafts/') || url === '/maintenance/facilities')).toBe(true);
    expect(publishedRoutes()).toEqual([]);
  });

  it('US-89.4 the list alternative shows every slot with day, school-local time and a screen-reader label', async () => {
    routeGet({ ...baseView, slot_count: 1, revision: 2 });
    writeWorkingCopy(DRAFT_ID, { slots: [slot('08:00', '08:40')], syncedRevision: 2 });
    renderEditor();
    await userEvent.click(await screen.findByRole('button', { name: 'List' }));
    const list = screen.getByRole('list', { name: /Draft slots in week order/ });
    const group = within(list).getByRole('group');
    await waitFor(() =>
      expect(group).toHaveAccessibleName(/Slot 1: Mathematics, Form 1 A, Monday 08:00 to 08:40 Africa\/Nairobi time/),
    );
    expect(within(group).getByText('Monday 08:00 to 08:40')).toBeInTheDocument();
  });
});
