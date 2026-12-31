/**
 * Feature 96 FR-017 and FR-018: from a finished onboarding batch, place its
 * learners in one published cohort. The batch comes back through the stored
 * resume pointer; nothing is typed.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';

const access = vi.hoisted(() => ({ projection: { status: 'loading' } as CapabilityProjection }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => access.projection,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    hasRole: () => true,
    getCurrentOrganizationId: () => 'org-1',
    profile: { id: 'caller-1', school_id: 'org-1', tenant_id: 't1' },
  }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
const roster = vi.hoisted(() => ({
  fetchRosterOptions: vi.fn(),
  getLearnerBatch: vi.fn(),
  listLearnerBatchItems: vi.fn(),
}));
vi.mock('@/lib/api/learner-batches', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/learner-batches')>()),
  ...roster,
}));
const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: http }));
import RosterBatchPage from './RosterBatchPage';
import { saveLearnerBatchResume } from './roster-batch-session';
import { emittable } from '@/tests/support/capability-stand-in';

const BATCH = '11111111-1111-4111-8111-111111111111';
const PLACEMENT = '22222222-2222-4222-8222-222222222222';
const SLOW = { timeout: 5000 };
const ALL = [
  'BP-LEARNER-ONBOARD-BATCH-001',
  'BP-ENROLMENT-BATCH-001',
  'BP-ENROLMENT-CREATE-001',
  'BP-ACADEMIC-COHORT-001',
];
let kinds: string[];

const admit = (ids: string[]) => {
  access.projection = {
    status: 'ready',
    admitted: emittable(ids),
    fetchedAt: Date.now(),
  } as unknown as CapabilityProjection;
};

const counts = (committed: number, rejected = 0, conflicted = 0) => ({
  pending: 0, committed, rejected, conflicted, indeterminate: 0, skipped_duplicate: 0,
});
const item = (index: number, outcome: string) => ({
  item_index: index,
  item_id: `item-${index}`,
  learner_number: `LN-${index + 1}`,
  first_name: 'Amina',
  last_name: `Learner ${index + 1}`,
  outcome,
  error_code: null,
  validation_code: null,
  policy_version: null,
  effect_id: null,
  student_id: outcome === 'committed' ? `student-${index}` : null,
  enrollment_id: null,
  superseding_outcome: null,
});
const placement = (state: string, committed: number, conflicted = 0) => ({
  batch_id: PLACEMENT,
  intent_id: 'i',
  organization_id: 'org-1',
  operation: 'enrolment',
  cohort_version_id: 'cohort-1',
  effective_from: '2026-01-05',
  state,
  total_items: 2,
  next_item_index: state === 'validated' ? 0 : 2,
  counts: state === 'validated' ? { ...counts(0), pending: 2 } : counts(committed, 0, conflicted),
  contract_version: 3,
});

beforeEach(() => {
  vi.clearAllMocks();
  kinds = ['EXISTING_LEARNER_RECORD'];
  admit(ALL);
  saveLearnerBatchResume({ batchId: BATCH, intentId: 'onboarding', organizationId: 'org-1' });
  roster.fetchRosterOptions.mockResolvedValue({
    academic_years: [], class_sections: [], academic_years_truncated: false, class_sections_truncated: false,
  });
  roster.getLearnerBatch.mockResolvedValue({
    batch_id: BATCH, intent_id: 'onboarding', organization_id: 'org-1', academic_year_id: 'year-1',
    state: 'completed_with_failures', total_items: 3, next_item_index: 3, counts: counts(2, 1), contract_version: 2,
  });
  roster.listLearnerBatchItems.mockResolvedValue({
    data: [item(0, 'committed'), item(1, 'rejected'), item(2, 'committed')],
    meta: { limit: 100, hasMore: false, nextAfter: null },
  });
  http.get.mockImplementation((url: string, config?: { params?: { cursor?: string } }) => {
    if (url === '/academic/cohorts') {
      const later = !!config?.params?.cursor;
      return Promise.resolve({
        data: {
          data: [
            later
              ? { id: 'cohort-1', name: 'Form 1 East', level_code: 'F1', status: 'published' }
              : { id: 'cohort-0', name: 'Form 1 West', level_code: 'F1', status: 'published' },
          ],
          meta: { limit: 100, hasMore: !later, nextCursor: later ? null : 'cohort-0' },
        },
      });
    }
    return Promise.resolve({
      data: url.endsWith('/published')
        ? { policy: { id: 'p1', version_no: 1, status: 'published', prerequisite_kinds: kinds } }
        : { data: [], meta: { limit: 100, hasMore: false, nextAfter: null } },
    });
  });
  http.post.mockImplementation((url: string) =>
    Promise.resolve({
      data: url.endsWith('/commit') ? placement('committed', 2) : placement('validated', 0),
    }),
  );
});

function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RosterBatchPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
const startPlacing = async () =>
  fireEvent.click(await screen.findByRole('button', { name: 'Place learners' }, SLOW));

describe('feature-96 FR-018 place the learners of a finished onboarding batch', () => {
  it('sends only the created learners, without a prerequisite record, and reports the result', async () => {
    open();
    await startPlacing();
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Class or cohort/ }, SLOW));
    const options = within(await screen.findByRole('listbox'));
    fireEvent.click(options.getByText(/Form 1 East/));
    fireEvent.change(screen.getByLabelText(/Start day/), { target: { value: '2026-01-05' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Place learners now' }, SLOW));

    expect(await screen.findByText('2 learners placed.', {}, SLOW)).toBeInTheDocument();
    const [path, body] = http.post.mock.calls[0];
    expect(path).toBe('/enrolment-batches');
    expect(body).toMatchObject({ organization_id: 'org-1', cohort_version_id: 'cohort-1', effective_from: '2026-01-05' });
    expect(body.items.map((i: Record<string, string>) => [i.learner_id, i.learner_number])).toEqual([
      ['student-0', 'LN-1'],
      ['student-2', 'LN-3'],
    ]);
    expect(body.items[0]).not.toHaveProperty('prerequisite_record_id');
    expect(http.post.mock.calls[1][0]).toBe(`/enrolment-batches/${PLACEMENT}/commit`);
    expect(http.post.mock.calls[1][1]).toEqual({ intent_id: body.intent_id });
  }, 20000);

  it('sends the same request again after an unanswered placement', async () => {
    http.post.mockRejectedValueOnce(new Error('Network Error'));
    open();
    await startPlacing();
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Class or cohort/ }, SLOW));
    fireEvent.click(within(await screen.findByRole('listbox')).getByText(/Form 1 East/));
    fireEvent.click(await screen.findByRole('button', { name: 'Place learners now' }, SLOW));
    expect(await screen.findByText(/nobody is placed twice/, {}, SLOW)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Place learners now' }));
    expect(await screen.findByText('2 learners placed.', {}, SLOW)).toBeInTheDocument();
    expect(http.post.mock.calls[1][1]).toEqual(http.post.mock.calls[0][1]);
  }, 20000);

  it('says which policy to publish when the school has not listed the reserved kind', async () => {
    kinds = ['ACCEPTED_OFFER'];
    open();
    await startPlacing();
    expect(await screen.findByText(/publish a policy that lists EXISTING_LEARNER_RECORD/, {}, SLOW)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Enrolment prerequisites' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Place \d+ learners|Place learners now/ })).toBeDisabled();
  }, 20000);

  it('asks for no class on the roster screen and reports no cut list of sections', async () => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    roster.fetchRosterOptions.mockResolvedValue({
      academic_years: [{ id: 'year-1', name: 'First year', start_date: '2026-01-01', end_date: '2026-12-31', is_current: true }],
      class_sections: [{ id: 's-1', name: 'East', grade_level_id: 'g', academic_year_id: 'year-1', capacity: 30 }],
      academic_years_truncated: false,
      class_sections_truncated: true,
    });
    open();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add a row' })).toBeEnabled(), SLOW);
    fireEvent.click(screen.getByRole('button', { name: 'Add a row' }));
    expect(screen.getByRole('columnheader', { name: 'Last name' })).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Class' })).toBeNull();
    expect(screen.queryByText(/Some choices are not shown/)).toBeNull();
  }, 20000);

  it('offers nothing without the enrolment batch capability', async () => {
    admit(['BP-LEARNER-ONBOARD-BATCH-001']);
    open();
    await waitFor(() => expect(screen.getAllByText('Committed').length).toBeGreaterThan(0), SLOW);
    expect(screen.queryByRole('button', { name: 'Place learners' })).toBeNull();
  }, 20000);
});
