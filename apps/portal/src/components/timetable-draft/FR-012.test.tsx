/**
 * FR-012 (BP-TIMETABLE-PUBLISH-001): overlapping terms, impossible local times,
 * cross-school rooms and concurrent collisions preserve the published version and
 * require deliberate validated publication; the publish operation stays independent
 * of draft, view and withdraw.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get, post, put } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post, put } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));
vi.mock('@/lib/api/scheduling/schedule-options', () => ({
  fetchTimetableOptionClasses: vi.fn(async () => []),
  fetchTimetableOptionSubjects: vi.fn(async () => []),
  fetchTimetableOptionTeachers: vi.fn(async () => []),
}));

import { resetTimetableIntents, type TimetableDraftSlotInput } from '@/hooks/useTimetableDraft';
import { TimetableDraftEditor } from './TimetableDraftEditor';
import { publishReadiness } from './publish-readiness';
import { resetWorkingCopies, writeWorkingCopy } from './working-copies';

const DRAFT_ID = '11111111-1111-4111-8111-111111111111';
const validated = {
  id: DRAFT_ID, name: 'Term 2', state: 'validated', period_id: 'p1', school_timezone: 'Africa/Johannesburg',
  revision: 5, base_version: 2, slot_count: 2, policy_version_id: 'pv1', valid: true, errors: [] as unknown[],
};
const slot = (day: number): TimetableDraftSlotInput => ({
  class_section_id: 'sec-1', subject_id: 'sub-1', local_day: day, local_start: '08:00', local_end: '08:40',
  local_date_from: '2026-09-07', local_date_to: '2026-12-11', staff_ids: [],
});
const refusal = (status: number, code: string, details: unknown = null) => ({
  response: { status, data: { error: { code, message: 'refused', details } } },
});

function renderEditor() {
  get.mockImplementation(async (url: string) => {
    if (url === `/timetables/drafts/${DRAFT_ID}`) return { data: validated };
    if (url === '/maintenance/facilities') return { data: [] };
    throw new Error(`unexpected GET ${url}`);
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TimetableDraftEditor draftId={DRAFT_ID} periods={[{ id: 'p1', name: 'Term 2' }]} />
    </QueryClientProvider>,
  );
}

async function confirmPublish() {
  await userEvent.click(await screen.findByRole('button', { name: 'Publish timetable' }));
  const dialog = await screen.findByRole('dialog');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Publish' }));
}

const draftReads = () => get.mock.calls.filter(([url]) => url === `/timetables/drafts/${DRAFT_ID}`).length;

describe('FR-012 invalid or colliding schedules keep the published version', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetWorkingCopies();
    resetTimetableIntents();
    writeWorkingCopy(DRAFT_ID, { slots: [slot(1), slot(2)], syncedRevision: 5 });
  });

  it('FR-012 a re-validation failure at commit lists each error and publishes nothing', async () => {
    post.mockRejectedValueOnce(
      refusal(422, 'TIMETABLE.VALIDATION_FAILED', {
        errors: [
          { type: 'overlapping_terms' },
          { type: 'impossible_local_time', slot_no: 1 },
          { type: 'cross_school', kind: 'room', slot_no: 2 },
          { type: 'removed_assignment', slot_no: 2, reason: 'teacher_not_assigned' },
        ],
      }),
    );
    renderEditor();
    await confirmPublish();
    const list = await screen.findByRole('list', { name: 'Validation problems' });
    for (const label of ['Overlapping term', 'Impossible local time', 'Cross-school reference', 'Removed assignment']) {
      expect(within(list).getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText(/checked the draft again when you tried to publish/)).toBeInTheDocument();
    expect(screen.getByText(/Nothing was published; the current timetable is unchanged/)).toBeInTheDocument();
    expect(screen.queryByText(/Published as version/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Publish timetable' })).toBeDisabled();
  });

  it('FR-012 a concurrent resource collision names the resource kind and refreshes the draft', async () => {
    post.mockRejectedValueOnce(refusal(409, 'TIMETABLE.RESOURCE_CONFLICT', { resource_kind: 'room', resource_id: 'r' }));
    renderEditor();
    await confirmPublish();
    expect(await screen.findByText(/A room in this draft is already booked/)).toBeInTheDocument();
    expect(screen.queryByText(/Published as version/)).not.toBeInTheDocument();
    await waitFor(() => expect(draftReads()).toBe(2));
  });

  it('FR-012 a concurrent edit puts the editor in a reload state instead of retrying', async () => {
    post.mockRejectedValueOnce(refusal(409, 'TIMETABLE.VERSION_CONFLICT'));
    renderEditor();
    await confirmPublish();
    expect(await screen.findByText('The draft changed')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Publish timetable' })).toBeDisabled();
    expect(screen.getByTestId('publish-disabled-reason')).toHaveTextContent('Reload it before publishing');
    expect(post).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Reload draft' }));
    await waitFor(() => expect(screen.queryByText('The draft changed')).not.toBeInTheDocument());
    expect(draftReads()).toBeGreaterThanOrEqual(2);
  });

  it('FR-012 a changed policy is a conflict that needs a fresh validation', async () => {
    post.mockRejectedValueOnce(refusal(409, 'TIMETABLE.POLICY_STALE'));
    renderEditor();
    await confirmPublish();
    expect(await screen.findByText(/scheduling policy changed/)).toBeInTheDocument();
  });

  it('FR-012 readiness: publish is never offered for a draft with errors, unsaved edits or no validation', () => {
    const base = { state: 'validated' as const, valid: true, errors: [], slot_count: 2 };
    const input = { unsavedChanges: false, conflict: false, busy: false, published: false };
    expect(publishReadiness({ ...input, draft: base })).toEqual({ ready: true });
    expect(publishReadiness({ ...input, draft: { ...base, errors: [{ type: 'stale_base' }] } }).ready).toBe(false);
    expect(publishReadiness({ ...input, draft: { ...base, state: 'draft', valid: false } }).ready).toBe(false);
    expect(publishReadiness({ ...input, unsavedChanges: true, draft: base }).ready).toBe(false);
    expect(publishReadiness({ ...input, conflict: true, draft: base }).ready).toBe(false);
    expect(publishReadiness({ ...input, draft: { ...base, slot_count: 0 } }).ready).toBe(false);
  });
});
