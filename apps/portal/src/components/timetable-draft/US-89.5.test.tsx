/**
 * US-89.5 Publish exactly one validated version
 * (BP-TIMETABLE-PUBLISH-AC-001, BP-BLUEPRINT-0173-R03-AC-001, BP-BLUEPRINT-0513-R02-AC-001).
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
import { resetWorkingCopies, writeWorkingCopy } from './working-copies';

const DRAFT_ID = '11111111-1111-4111-8111-111111111111';
const validated = {
  id: DRAFT_ID, name: 'Term 1', state: 'validated', period_id: 'p1', school_timezone: 'Africa/Lagos',
  revision: 3, base_version: 6, slot_count: 1, policy_version_id: 'pv1', valid: true, errors: [] as unknown[],
};
const PUBLISHED = {
  id: '22222222-2222-4222-8222-222222222222', version_no: 8, state: 'published', period_id: 'p1',
  school_timezone: 'Africa/Lagos', provenance: { draft_id: DRAFT_ID, version_no: 8 },
};
const slot: TimetableDraftSlotInput = {
  class_section_id: 'sec-1', subject_id: 'sub-1', local_day: 2, local_start: '10:00', local_end: '10:40',
  local_date_from: '2026-09-07', local_date_to: '2026-12-11', staff_ids: [],
};
const lost = () => Object.assign(new Error('timeout'), { response: undefined });

function renderEditor(draft: unknown) {
  get.mockImplementation(async (url: string) => {
    if (url === `/timetables/drafts/${DRAFT_ID}`) return { data: draft };
    if (url === '/maintenance/facilities') return { data: [] };
    throw new Error(`unexpected GET ${url}`);
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TimetableDraftEditor draftId={DRAFT_ID} periods={[{ id: 'p1', name: 'Term 1' }]} />
    </QueryClientProvider>,
  );
}

async function confirmPublish() {
  await userEvent.click(await screen.findByRole('button', { name: 'Publish timetable' }));
  const dialog = await screen.findByRole('dialog', { name: 'Publish this timetable?' });
  expect(dialog).toHaveTextContent('Students and staff will see it');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Publish' }));
}

describe('US-89.5 publish exactly one validated version', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetWorkingCopies();
    resetTimetableIntents();
    writeWorkingCopy(DRAFT_ID, { slots: [slot], syncedRevision: 3 });
  });

  it('BP-TIMETABLE-PUBLISH-AC-001 publishes the validated revision once, with provenance shown', async () => {
    post.mockResolvedValueOnce({ data: PUBLISHED });
    renderEditor(validated);
    await confirmPublish();
    expect(await screen.findByText('Published as version 8')).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/timetables/drafts/${DRAFT_ID}/publish`);
    expect(body).toEqual({ intent_id: expect.any(String), base_version: 3 });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(screen.getByTestId('draft-state-chip')).toHaveTextContent('Published (version 8)');
    expect(screen.queryByRole('button', { name: /Publish timetable|Retry publish/ })).not.toBeInTheDocument();
  });

  it('BP-TIMETABLE-PUBLISH-AC-001 a lost response is retried with the same intent and replay returns the same version', async () => {
    post
      .mockRejectedValueOnce(lost())
      .mockRejectedValueOnce(lost())
      .mockRejectedValueOnce(lost())
      .mockResolvedValueOnce({ data: PUBLISHED });
    renderEditor(validated);
    await confirmPublish();
    const retry = await screen.findByRole('button', { name: 'Retry publish' }, { timeout: 5000 });
    expect(screen.getByText(/could not confirm whether the timetable was published/)).toBeInTheDocument();
    await userEvent.click(retry);
    expect(await screen.findByText('Published as version 8')).toBeInTheDocument();
    const intents = post.mock.calls.map(([, body]) => body.intent_id);
    expect(intents).toHaveLength(4);
    expect(new Set(intents).size).toBe(1);
  }, 10_000);

  it('BP-BLUEPRINT-0173-R03-AC-001 an unvalidated draft cannot be published', async () => {
    renderEditor({ ...validated, state: 'draft', valid: false });
    expect(await screen.findByRole('button', { name: 'Publish timetable' })).toBeDisabled();
    expect(screen.getByTestId('publish-disabled-reason')).toHaveTextContent('Validate the draft before publishing.');
    expect(post).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0513-R02-AC-001 an actor without the publish capability is refused and nothing is published', async () => {
    post.mockRejectedValueOnce({
      response: { status: 403, data: { error: { code: 'TIMETABLE.CAPABILITY_DENIED', message: 'denied' } } },
    });
    renderEditor(validated);
    await confirmPublish();
    expect(await screen.findByText(/do not have permission to publish timetables/)).toBeInTheDocument();
    expect(screen.queryByText(/Published as version/)).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(get.mock.calls.filter(([u]) => u === `/timetables/drafts/${DRAFT_ID}`).length).toBe(2));
  });
});
