/**
 * FR-018 (INV-TRUTH-015) portal half: unentered and unpublished grades are
 * displayed as such, never as zero or published; a failed read is an error,
 * never "not entered"; no client total or publication state is sent.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-drafts';
import { saveGradeDraft } from '@/lib/api/academic-publication/grade-drafts';
import { GradeLifecycleEntry } from '@/components/grades/lifecycle-entry/GradeLifecycleEntry';
// No current school: the assigned-assessment picker is absent; these cases use the typed id.
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => null }),
}));
import GradeEntry from '@/pages/grades/GradeEntry';
import {
  compareDecimalStrings,
  displayScore,
  gradeStateLabel,
  isPublished,
  toExactMaximum,
  validateScoreInput,
} from '@/components/grades/lifecycle-entry/grade-entry-model';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
// The teacher's own list (FR-022) is proven by its route test; here it only
// chooses the assessment the entry under test then opens.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: () => true }));
vi.mock('@/components/grades/lifecycle-entry/DraftAssessmentList', () => ({
  DraftAssessmentList: ({ onOpen }: { onOpen: (chosen: object) => void }) => (
    <>
      <button type="button" onClick={() => onOpen({ id: '11111111-1111-4111-8111-111111111111', name: 'Term 1 Maths', subject_name: '', class_name: '', max_value: null })}>Open assessment</button>
    </>
  ),
}));
vi.mock('@/lib/api/grades/assessments', () => ({
  fetchAssessmentById: () =>
    Promise.resolve({ id: '11111111-1111-4111-8111-111111111111', name: 'Term 1 Maths' }),
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: { title?: string }) => <div data-testid="read-error">{title}</div>,
}));

const A = '11111111-1111-4111-8111-111111111111';
const L1 = '22222222-2222-4222-8222-222222222222';

function version(over: Partial<GradeVersionView> = {}): GradeVersionView {
  return {
    id: 'v', assessment_id: A, learner_id: L1, version: 1, state: 'DRAFT', source: 'PORTAL',
    value: null, value_status: 'NOT_ENTERED', max_value: '50', base_version: null,
    supersedes_version_id: null, correction_of_version_id: null, appeal_id: null, reason: null,
    acted_by: 'u1', acted_at: '2026-11-01T00:00:00.000Z', ...over,
  };
}

function renderEntry(latestVersions: readonly GradeVersionView[] = []) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GradeLifecycleEntry
        assessmentId={A}
        assessmentName="Term 1 Maths"
        maxValue="50"
        learners={[{ learnerId: L1, label: 'Ama Mensah' }]}
        latestVersions={latestVersions}
        bulkAvailability={{ enabled: false, reason: 'off' }}
        onReloadScale={vi.fn()}
        onReloadCohort={vi.fn()}
      />
    </QueryClientProvider>,
  );
}

describe('FR-018 unknown state is never zero or published', () => {
  beforeEach(() => { api.get.mockReset(); api.put.mockReset(); });

  it('labels an unentered value as Not entered, never 0', () => {
    expect(displayScore(null)).toBe('Not entered');
    expect(displayScore(version())).toBe('Not entered');
    expect(displayScore(version({ value: '0', value_status: 'ENTERED' }))).toBe('0');
    expect(validateScoreInput('', '50')).toEqual({ ok: true, value: null });
    expect(validateScoreInput('   ', '50')).toEqual({ ok: true, value: null });
  });

  it('labels only the PUBLISHED state as published', () => {
    for (const state of ['DRAFT', 'SUBMITTED', 'RETURNED', 'MODERATED', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'SOMETHING_NEW']) {
      const view = version({ state, value: '10', value_status: 'ENTERED' });
      expect(isPublished(view)).toBe(false);
      expect(gradeStateLabel(view)).toMatch(/not published/);
    }
    expect(gradeStateLabel(version({ state: 'PUBLISHED' }))).toBe('Published');
  });

  it('compares scores as exact decimals, not binary floats', () => {
    expect(compareDecimalStrings('50.0000', '50')).toBe(0);
    expect(compareDecimalStrings('50.0001', '50')).toBe(1);
    expect(compareDecimalStrings('9.9', '10')).toBe(-1);
    expect(validateScoreInput('50.0001', '50').ok).toBe(false);
    expect(toExactMaximum('12.5')).toBe('12.5');
    expect(toExactMaximum(Number.NaN)).toBeNull();
  });

  it('renders an unentered draft row as Not entered and not published', async () => {
    renderEntry([version()]);
    const row = await screen.findByTestId(`grade-row-${L1}`);
    const chip = within(row).getByTestId('grade-state-chip');
    expect(chip).toHaveTextContent('Not entered');
    expect(chip).toHaveTextContent('not published');
    expect(within(row).getByLabelText('Score for Ama Mensah')).toHaveValue('');
  });

  it('shows a failed cohort read as an error, never as Not entered', async () => {
    const user = userEvent.setup();
    api.get.mockImplementation((url: string) =>
      url.includes('/cohort')
        ? Promise.reject({ response: { status: 500, data: {} } })
        : Promise.resolve({ data: { id: A, name: 'Term 1 Maths' } }),
    );
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter><GradeEntry /></MemoryRouter>
      </QueryClientProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Open assessment' }));
    expect(await screen.findByTestId('read-error')).toBeInTheDocument();
    expect(screen.queryByText('Not entered')).not.toBeInTheDocument();
    expect(screen.queryByTestId('grade-state-chip')).not.toBeInTheDocument();
  });

  it('sends no client total, rank, role, scope or publication state', async () => {
    api.put.mockResolvedValue({ data: version() });
    await saveGradeDraft({
      assessmentId: A, learnerId: L1, intentId: 'i-1', baseVersion: null, value: null, draftedMaxValue: '50',
    });
    const body = api.put.mock.calls[0][1] as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(['base_version', 'drafted_max_value', 'intent_id', 'value']);
  });
});
