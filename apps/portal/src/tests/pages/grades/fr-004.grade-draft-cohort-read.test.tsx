/**
 * FR-004 (BP-GRADE-DRAFT-001, INV-AUTHZ-046): the Grade Entry page reads the
 * draft cohort support route only. It never calls the class-roster route or
 * the per-learner grade history: those are refused for a grant-only teacher.
 * The cohort read supplies the roster, the exact maximum and each listed
 * learner's newest version; a truncated roster is refused instead of being
 * silently shortened, and a failed read is an error, never "Not entered".
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  GRADE_DRAFT_COHORT_MAX,
  type GradeDraftCohort,
  type GradeVersionView,
} from '@/lib/api/academic-publication/grade-drafts';
// No current school: the assigned-assessment picker is absent; these cases use the typed id.
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => null }),
}));
import GradeEntry from '@/pages/grades/GradeEntry';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
// The teacher's own list (FR-022) is proven by its route test; here it only
// chooses the assessment the entry under test then opens.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: () => true }));
vi.mock('@/components/grades/lifecycle-entry/DraftAssessmentList', () => ({
  DraftAssessmentList: ({ onOpen }: { onOpen: (chosen: object) => void }) => (
    <>
      <button type="button" onClick={() => onOpen({ id: '11111111-1111-4111-8111-111111111111', name: 'Assessment', subject_name: '', class_name: '', max_value: null })}>Open assessment</button>
    </>
  ),
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: { title?: string }) => <div data-testid="read-error">{title}</div>,
}));

const A = '11111111-1111-4111-8111-111111111111';
const L1 = '22222222-2222-4222-8222-222222222222';
const L2 = '33333333-3333-4333-8333-333333333333';

function version(over: Partial<GradeVersionView> = {}): GradeVersionView {
  return {
    id: 'v1', assessment_id: A, learner_id: L1, version: 1, state: 'DRAFT', source: 'PORTAL',
    value: '40', value_status: 'ENTERED', max_value: '50', base_version: null,
    supersedes_version_id: null, correction_of_version_id: null, appeal_id: null, reason: null,
    acted_by: 'u1', acted_at: '2026-11-01T00:00:00.000Z', ...over,
  };
}

function cohort(over: Partial<GradeDraftCohort> = {}): GradeDraftCohort {
  return {
    assessment_id: A,
    max_value: '50',
    learners: [
      { learner_id: L1, label: 'Ama Mensah' },
      { learner_id: L2, label: 'Kofi Boateng' },
    ],
    latest_versions: [],
    truncated: false,
    ...over,
  };
}

const refusal = () => Promise.reject({ response: { status: 403, data: {} } });

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter><GradeEntry /></MemoryRouter>
    </QueryClientProvider>,
  );
}

async function openAssessment() {
  const user = userEvent.setup();
  renderPage();
  await user.click(screen.getByRole('button', { name: 'Open assessment' }));
}

function calledUrls(): string[] {
  return api.get.mock.calls.map(([url]) => String(url));
}

describe('FR-004 grade entry reads the draft cohort', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.put.mockReset();
    api.post.mockReset();
  });

  it('FR-004: opens the assessment with the cohort read and no roster or history route', async () => {
    api.get.mockImplementation((url: string) =>
      Promise.resolve({ data: url.includes('/cohort') ? cohort() : { id: A, name: 'Term 1 Maths' } }),
    );
    await openAssessment();
    expect(await screen.findByRole('table', { name: 'Grade drafts' })).toBeInTheDocument();
    expect(calledUrls()).toContain(`/academic-publication/grades/drafts/${A}/cohort`);
    expect(calledUrls().some((url) => url.includes('/teacher/classes/'))).toBe(false);
    expect(calledUrls().some((url) => url.includes('/grades/history/'))).toBe(false);
    expect(GRADE_DRAFT_COHORT_MAX).toBe(100);
  });

  it('FR-004: refuses a truncated roster without an entry table or Save draft control', async () => {
    api.get.mockImplementation((url: string) =>
      Promise.resolve({ data: url.includes('/cohort') ? cohort({ truncated: true }) : { id: A, name: 'Term 1 Maths' } }),
    );
    await openAssessment();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This roster has more than 100 learners, so it cannot be entered here.',
    );
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Save draft/ })).not.toBeInTheDocument();
  });

  it('FR-004: a failed cohort read is an error, never “Not entered”', async () => {
    api.get.mockImplementation((url: string) =>
      url.includes('/cohort') ? refusal() : Promise.resolve({ data: { id: A, name: 'Term 1 Maths' } }),
    );
    await openAssessment();
    expect(await screen.findByTestId('read-error')).toHaveTextContent(
      'The assessment roster could not be loaded',
    );
    expect(screen.queryByText('Not entered')).not.toBeInTheDocument();
  });

  it('FR-004: shows a latest version as the learner state and a missing one as Not entered', async () => {
    api.get.mockImplementation((url: string) =>
      Promise.resolve({
        data: url.includes('/cohort')
          ? cohort({ latest_versions: [version({ learner_id: L1 })] })
          : { id: A, name: 'Term 1 Maths' },
      }),
    );
    await openAssessment();
    const listed = await screen.findByTestId(`grade-row-${L1}`);
    expect(within(listed).getByTestId('grade-state-chip')).toHaveTextContent(
      'Draft · pending, not published',
    );
    const absent = screen.getByTestId(`grade-row-${L2}`);
    expect(within(absent).getByTestId('grade-state-chip')).toHaveTextContent('Not entered');
  });

  it('FR-004: a failed assessment-name read still renders entry as “Assessment”', async () => {
    api.get.mockImplementation((url: string) =>
      url.includes('/cohort')
        ? Promise.resolve({ data: cohort() })
        : Promise.reject(new Error('name read failed')),
    );
    await openAssessment();
    expect(await screen.findByRole('heading', { name: 'Assessment' })).toBeInTheDocument();
    expect(screen.getByText('Maximum score: 50')).toBeInTheDocument();
    expect(screen.getByTestId(`grade-row-${L1}`)).toBeInTheDocument();
  });
});
