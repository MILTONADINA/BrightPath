/**
 * Feature 96 US-96.1 (BP-BLUEPRINT-0472-AC-001) — roster batch screen.
 * A 5-learner batch where one learner's class fills during processing: four
 * committed, one rejected with a reason, and the screen shows a completed-
 * with-failures banner with counts — never a success banner.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { act } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type {
  LearnerBatchItem,
  LearnerBatchSummary,
  RosterOptions,
} from '@/lib/api/learner-batches';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { MemoryRouter } from 'react-router-dom';

const auth = vi.hoisted(() => ({ admin: true, school: 'org-1' as string | null }));
const access = vi.hoisted(() => ({ projection: { status: 'loading' } as CapabilityProjection }));
const grants = vi.hoisted(() => ({ fetchGrants: vi.fn() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => access.projection,
}));
vi.mock('@/pages/admin/role-grants/grants-api', () => grants);
const net = vi.hoisted(() => ({ online: true }));
const api = vi.hoisted(() => ({
  fetchRosterOptions: vi.fn(),
  createLearnerBatch: vi.fn(),
  commitLearnerBatch: vi.fn(),
  getLearnerBatch: vi.fn(),
  listLearnerBatchItems: vi.fn(),
  cancelLearnerBatch: vi.fn(),
  supersedeLearnerBatchItem: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    hasRole: (role: string) => auth.admin && role === 'admin',
    getCurrentOrganizationId: () => auth.school,
    profile: { id: 'caller-1', school_id: auth.school, tenant_id: 't1' },
  }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => net.online }));

vi.mock('@/lib/api/learner-batches', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/learner-batches')>()),
  ...api,
}));

import RosterBatchPage from '@/pages/students/roster-batch/RosterBatchPage';
import { RosterBatchEntryButton } from '@/pages/students/roster-batch/RosterBatchRoute';
import { emittable } from '@/tests/support/capability-stand-in';

const BATCH = '11111111-1111-4111-8111-111111111111';

function summary(
  state: LearnerBatchSummary['state'],
  counts: Partial<LearnerBatchSummary['counts']>
): LearnerBatchSummary {
  return {
    batch_id: BATCH,
    intent_id: 'intent',
    organization_id: 'org-1',
    academic_year_id: 'year-1',
    state,
    total_items: 5,
    next_item_index: state === 'validated' ? 0 : 5,
    counts: {
      pending: 0,
      committed: 0,
      rejected: 0,
      conflicted: 0,
      indeterminate: 0,
      skipped_duplicate: 0,
      ...counts,
    },
    contract_version: 1,
  };
}

function item(
  i: number,
  outcome: LearnerBatchItem['outcome'],
  code: string | null = null
): LearnerBatchItem {
  return {
    item_index: i,
    item_id: `item-${i}`,
    learner_number: `LN-${i + 1}`,
    first_name: 'Amina',
    last_name: `Learner ${i + 1}`,
    outcome,
    error_code: code,
    validation_code: null,
    policy_version: null,
    effect_id: null,
    student_id: null,
    enrollment_id: null,
    superseding_outcome: null,
  };
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <RosterBatchEntryButton />
        <RosterBatchPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const PASTE = [1, 2, 3, 4, 5].map((n) => `LN-${n}\tAmina\tLearner ${n}\t7A\tenrolled`).join('\n');

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

describe('feature96 US-96.1 roster batch screen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    auth.admin = true;
    auth.school = 'org-1';
    access.projection = {
      status: 'ready',
      admitted: emittable(['BP-LEARNER-ONBOARD-BATCH-001']),
      fetchedAtMs: Date.now(),
    };
    grants.fetchGrants.mockResolvedValue({ data: [] });
    net.online = true;
    api.fetchRosterOptions.mockResolvedValue({
      academic_years: [
        {
          id: 'year-1',
          name: '2026',
          start_date: '2026-01-01',
          end_date: '2026-12-31',
          is_current: true,
        },
        {
          id: 'year-2',
          name: '2027',
          start_date: '2027-01-01',
          end_date: '2027-12-31',
          is_current: false,
        },
      ],
      class_sections: [
        {
          id: 'sec-7a',
          name: '7A',
          grade_level_id: 'grade-7',
          academic_year_id: 'year-1',
          capacity: 30,
        },
      ],
      academic_years_truncated: false,
      class_sections_truncated: false,
    });
  });

  it('BP-BLUEPRINT-0472-AC-001 shows a completed-with-failures banner, never success, when one learner is rejected', async () => {
    api.createLearnerBatch.mockResolvedValue(summary('validated', { pending: 5 }));
    api.commitLearnerBatch.mockResolvedValue(
      summary('completed_with_failures', { committed: 4, rejected: 1 })
    );
    api.listLearnerBatchItems.mockResolvedValue({
      data: [
        item(0, 'committed'),
        item(1, 'committed'),
        item(2, 'rejected', 'ENROLMENT.BATCH.CAPACITY_CHANGED'),
        item(3, 'committed'),
        item(4, 'committed'),
      ],
      meta: { limit: 25, hasMore: false, nextAfter: null },
    });
    const { container } = renderPage();

    expect(await screen.findByText('No batch yet')).toBeInTheDocument();
    expect(container.querySelector('input[type="file"]')).toBeNull();

    await waitFor(() => expect(screen.getByLabelText('Paste rows')).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Paste rows'), { target: { value: PASTE } });
    fireEvent.click(screen.getByRole('button', { name: 'Add pasted rows' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Validate' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Validate' }));

    await waitFor(() => expect(api.createLearnerBatch).toHaveBeenCalledTimes(1));
    const sent = api.createLearnerBatch.mock.calls[0][0];
    expect(sent.items).toHaveLength(5);
    expect(sent.items[0]).toEqual({
      learner_number: 'LN-1',
      first_name: 'Amina',
      last_name: 'Learner 1',
      status: 'enrolled',
    });
    expect(sent.items[0]).not.toHaveProperty('class_section_id');
    expect(sent.items[0]).not.toHaveProperty('grade_level_id');

    fireEvent.click(await screen.findByRole('button', { name: 'Commit' }));
    await waitFor(() => expect(api.commitLearnerBatch).toHaveBeenCalledTimes(1));
    expect(api.commitLearnerBatch.mock.calls[0][1]).toBe(sent.intent_id);

    expect(await screen.findByText('4 saved, 1 needs attention')).toBeInTheDocument();
    expect(screen.queryByText(/learners were saved\.$/)).toBeNull();
    expect(await screen.findByText('Rejected')).toBeInTheDocument();
    expect(screen.getAllByText('Committed')).toHaveLength(4);
    expect(
      screen.getByText('The class became full before this learner was saved.')
    ).toBeInTheDocument();
  });

  it('INV-AUTHZ-046 denies a role label alone without admission and never requests options', () => {
    access.projection = { status: 'ready', admitted: new Set(), fetchedAtMs: Date.now() };
    renderPage();
    expect(screen.getByText('You do not have access to roster batches')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(api.createLearnerBatch).not.toHaveBeenCalled();
    expect(api.fetchRosterOptions).not.toHaveBeenCalled();
  });

  it('OWNER-GRANT-001 BP-LEARNER-ONBOARD-BATCH-001 admits a grant-only administrator and entry button', async () => {
    auth.admin = false;
    renderPage();
    expect(await screen.findByText('No batch yet')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/students/roster-batch');
    expect(grants.fetchGrants).not.toHaveBeenCalled();
  });

  it.each(['loading', 'stale'] as const)(
    'OWNER-GRANT-001 BP-LEARNER-ONBOARD-BATCH-001 denies %s projection',
    (state) => {
      access.projection =
        state === 'loading'
          ? { status: 'loading' }
          : {
              status: 'ready',
              admitted: emittable(['BP-LEARNER-ONBOARD-BATCH-001']),
              fetchedAtMs: 0,
            };
      renderPage();
      expect(screen.getByText('You do not have access to roster batches')).toBeInTheDocument();
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
      expect(api.fetchRosterOptions).not.toHaveBeenCalled();
      expect(grants.fetchGrants).not.toHaveBeenCalled();
    }
  );

  it('INV-AUTHZ-046 requests options and renders the period selector for the sole grant school without a profile school', async () => {
    auth.admin = false;
    auth.school = null;
    grants.fetchGrants.mockResolvedValue({
      data: [
        { school_id: 'grant-school', state: 'ACTIVE' },
        { school_id: 'revoked-school', state: 'REVOKED' },
      ],
    });
    api.createLearnerBatch.mockResolvedValue(summary('validated', { pending: 5 }));
    renderPage();
    expect(await screen.findByText('No batch yet')).toBeInTheDocument();
    expect(grants.fetchGrants).toHaveBeenCalledWith({
      page: 1,
      limit: 100,
      principalId: 'caller-1',
      status: 'active',
    });
    expect(screen.getByRole('combobox', { name: 'Academic period' })).toBeInTheDocument();
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
    expect(api.fetchRosterOptions).toHaveBeenCalledWith('grant-school', undefined);
    await waitFor(() =>
      expect(api.fetchRosterOptions).toHaveBeenCalledWith('grant-school', 'year-1')
    );
    await waitFor(() => expect(screen.getByLabelText('Paste rows')).toBeEnabled());
    fireEvent.change(screen.getByLabelText('Paste rows'), { target: { value: PASTE } });
    fireEvent.click(screen.getByRole('button', { name: 'Add pasted rows' }));
    fireEvent.click(screen.getByRole('button', { name: 'Validate' }));
    await waitFor(() => expect(api.createLearnerBatch).toHaveBeenCalledTimes(1));
    expect(api.createLearnerBatch.mock.calls[0][0].organization_id).toBe('grant-school');
  });

  it.each([
    { data: [] },
    {
      data: [
        { school_id: 'one', state: 'ACTIVE' },
        { school_id: 'two', state: 'ACTIVE' },
      ],
    },
  ])(
    'OWNER-GRANT-001 BP-LEARNER-ONBOARD-BATCH-001 acts in no school for ambiguous or absent grants %j',
    async ({ data }) => {
      auth.school = null;
      grants.fetchGrants.mockResolvedValue({ data });
      renderPage();
      await waitFor(() => expect(grants.fetchGrants).toHaveBeenCalledTimes(1));
      // Let the grants answer settle and the page re-render before asserting (else this checks the pre-data state).
      await act(async () => {
        await grants.fetchGrants.mock.results[0].value;
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(screen.getByText('Choose a school before entering a roster.')).toBeInTheDocument();
      expect(screen.queryByText('No batch yet')).not.toBeInTheDocument();
      expect(api.fetchRosterOptions).not.toHaveBeenCalled();
      expect(api.createLearnerBatch).not.toHaveBeenCalled();
    }
  );

  it('INV-AUTHZ-046 requests sections for the selected academic year', async () => {
    renderPage();
    const selector = await screen.findByRole('combobox', { name: 'Academic period' });
    fireEvent.mouseDown(selector);
    fireEvent.click(await screen.findByRole('option', { name: '2027' }));
    await waitFor(() => expect(api.fetchRosterOptions).toHaveBeenCalledWith('org-1', 'year-2'));
  });

  // Sections are not offered here since FR-018, so only a cut list of periods warns.
  it('INV-AUTHZ-046 warns when academic_years_truncated is true', async () => {
    const options = await api.fetchRosterOptions.getMockImplementation()?.();
    api.fetchRosterOptions.mockResolvedValue({ ...options, academic_years_truncated: true });
    renderPage();
    const warning = await screen.findByText('Some choices are not shown. Please contact support.');
    expect(warning.closest('[role="alert"]')).toHaveClass('MuiAlert-standardWarning');
  });

  it('says nothing was saved while offline and sends nothing', async () => {
    const options: RosterOptions = await api.fetchRosterOptions.getMockImplementation()?.();
    const schoolOptions = deferred<RosterOptions>();
    const periodOptions = deferred<RosterOptions>();
    api.fetchRosterOptions
      .mockReturnValueOnce(schoolOptions.promise)
      .mockReturnValueOnce(periodOptions.promise);
    net.online = false;
    const { container } = renderPage();
    expect(await screen.findByText('You are offline - nothing was saved')).toBeInTheDocument();

    // Stage one: the offline banner does not make the school options ready.
    expect(api.fetchRosterOptions).toHaveBeenNthCalledWith(1, 'org-1', undefined);
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    expect(screen.queryByLabelText('Paste rows')).not.toBeInTheDocument();
    expect(api.createLearnerBatch).not.toHaveBeenCalled();
    await act(async () => {
      schoolOptions.resolve(options);
      await schoolOptions.promise;
    });

    // Stage two: school choices are only placeholders for the current period.
    // Hold its response pending and prove that entering a row is not possible.
    await waitFor(() => expect(api.fetchRosterOptions).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('combobox', { name: 'Academic period' })).toHaveTextContent('2026');
    expect(screen.getByLabelText('Paste rows')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add pasted rows' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Add a row' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Add a row' }));
    expect(screen.queryByLabelText('Learner number 1')).not.toBeInTheDocument();
    expect(api.createLearnerBatch).not.toHaveBeenCalled();

    // This barrier observes the current-period request AND completes its
    // controlled response. Moving it below the enabled-grid check must fail.
    const finishOptionsReadiness = async () => {
      await waitFor(() => expect(api.fetchRosterOptions).toHaveBeenCalledWith('org-1', 'year-1'));
      await act(async () => {
        periodOptions.resolve(options);
        await periodOptions.promise;
      });
    };
    await finishOptionsReadiness();
    await waitFor(() => expect(screen.getByLabelText('Paste rows')).toBeEnabled());
    fireEvent.change(await screen.findByLabelText('Paste rows'), { target: { value: PASTE } });
    expect(screen.getByRole('button', { name: 'Add pasted rows' })).toBeEnabled();
    fireEvent.click(screen.getByRole('button', { name: 'Add pasted rows' }));
    expect(screen.getByLabelText('Learner number 5')).toHaveValue('LN-5');
    expect(screen.getByRole('button', { name: 'Validate' })).toBeDisabled();
    expect(api.createLearnerBatch).not.toHaveBeenCalled();
  });

  it('offers Resume after a reload for the stored batch and resumes with the same intent', async () => {
    window.sessionStorage.setItem(
      'brightpath.feature96.rosterBatch.resume',
      JSON.stringify({ batchId: BATCH, intentId: 'stored-intent', organizationId: 'org-1' })
    );
    api.getLearnerBatch.mockResolvedValue({
      ...summary('processing', { committed: 2, pending: 3 }),
      next_item_index: 2,
    });
    api.commitLearnerBatch.mockResolvedValue(summary('committed', { committed: 5 }));
    api.listLearnerBatchItems.mockResolvedValue({
      data: [],
      meta: { limit: 25, hasMore: false, nextAfter: null },
    });
    renderPage();

    expect(await screen.findByText('You have an unfinished batch')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    await waitFor(() => expect(api.commitLearnerBatch).toHaveBeenCalledTimes(1));
    expect(api.commitLearnerBatch.mock.calls[0][0]).toBe(BATCH);
    expect(api.commitLearnerBatch.mock.calls[0][1]).toBe('stored-intent');
    expect(await screen.findByText('All 5 learners were saved.')).toBeInTheDocument();
  });
});
