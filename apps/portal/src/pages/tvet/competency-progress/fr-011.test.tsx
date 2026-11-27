/**
 * FR-011 (BP-BLUEPRINT-0615-001): the authorized learner/instructor
 * projection shows the exact denominator and rule version, a separate count
 * for competent, not-yet-competent, unassessed, missing, pending, conflicted
 * and invalidated, and the stated formula; missing entries are never counted
 * as assessed failures. The client never invents or defaults a state.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const mockGet = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import { CompetencyProgressView } from './CompetencyProgressView';
import { mapCompetencyProgress, CompetencyProgressShapeError } from '@/hooks/useTvet/competencyProgress';
import {
  ORG,
  PROGRAM,
  RULE_ID,
  STUDENT,
  refusal,
  renderWithClient,
} from '../competency-attempts/competency-test-fixtures';

const FORMULA =
  'percentage = floor(1000 * competent / denominator) / 10; denominator = every unit version the programme references; unassessed, missing, pending, conflicted and invalidated are counted separately and never as failures; null when denominator is 0';

function unit(key: string, state: string, competent: boolean, result: string | null = null) {
  return {
    unitKey: key,
    unitVersionId: `uv-${key}`,
    state,
    result,
    competent,
    derivation: { ruleVersionId: RULE_ID, componentOutcomeIds: [] },
  };
}

/** Seven units, one per state: the denominator is 7, competent 1. */
function everyStateProgress() {
  return {
    denominator: 7,
    ruleVersionIds: [RULE_ID],
    counts: {
      competent: 1,
      notYetCompetent: 1,
      unassessed: 1,
      missing: 1,
      pending: 1,
      conflicted: 1,
      invalidated: 1,
    },
    percentage: 14.2,
    formula: FORMULA,
    emptyReason: null,
    snapshotAt: '2026-11-12T08:00:00.000Z',
    units: [
      unit('WELD-01', 'assessed', true, 'Proficient'),
      unit('WELD-02', 'assessed', false, 'Developing'),
      unit('WELD-03', 'unassessed', false),
      unit('WELD-04', 'missing', false),
      unit('WELD-05', 'pending', false),
      unit('WELD-06', 'conflicted', false),
      unit('WELD-07', 'invalidated', false),
    ],
    page: 1,
    limit: 50,
    total: 7,
  };
}

const scope = { organizationId: ORG, studentId: STUDENT, programId: PROGRAM };

function serve(body: unknown) {
  mockGet.mockImplementation(() =>
    body instanceof Error ? Promise.reject(body) : Promise.resolve({ data: body }),
  );
}

const countCell = (key: string) => within(screen.getByTestId(`count-${key}`)).getAllByRole('cell')[0];

describe('FR-011 competency progress projection', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it('reads the projection through the backend, scoped to school and programme, bounded to 100', async () => {
    serve(everyStateProgress());
    renderWithClient(<CompetencyProgressView scope={scope} />);
    await waitFor(() => expect(mockGet).toHaveBeenCalled());
    const [url, config] = mockGet.mock.calls[0];
    expect(url).toBe(`/tvet/students/${STUDENT}/competency-progress`);
    expect(config.params).toMatchObject({ organization_id: ORG, program_id: PROGRAM, page: 1 });
    expect(config.params.limit).toBeLessThanOrEqual(100);
  });

  it('shows the exact denominator and rule version, the stated formula and each separate count', async () => {
    serve(everyStateProgress());
    renderWithClient(<CompetencyProgressView scope={scope} />);
    expect(await screen.findByRole('heading', { name: `7 competencies - rule ${RULE_ID}` })).toBeInTheDocument();
    expect(screen.getByTestId('progress-formula')).toHaveTextContent(FORMULA);
    expect(screen.getByTestId('progress-percentage')).toHaveTextContent('14.2% competent (1 of 7)');
    for (const key of ['competent', 'notYetCompetent', 'unassessed', 'missing', 'pending', 'conflicted', 'invalidated']) {
      expect(countCell(key)).toHaveTextContent('1');
    }
    expect(screen.getByTestId('count-denominator')).toHaveTextContent('7');
  });

  it('labels every unit state with text and never as a failure', async () => {
    serve(everyStateProgress());
    renderWithClient(<CompetencyProgressView scope={scope} />);
    await screen.findByTestId('unit-WELD-01');
    const label = (k: string) => within(screen.getByTestId(`unit-${k}`)).getAllByRole('cell')[0].textContent;
    expect(label('WELD-01')).toBe('Competent');
    expect(label('WELD-02')).toBe('Not yet competent');
    expect(label('WELD-03')).toBe('Not yet assessed');
    expect(label('WELD-04')).toBe('Missing evidence');
    expect(label('WELD-05')).toBe('Pending');
    expect(label('WELD-06')).toBe('Conflicted');
    expect(label('WELD-07')).toBe('Invalidated');
    // The rule vocabulary value is shown as recorded, not as a generic pass/fail.
    expect(within(screen.getByTestId('unit-WELD-01')).getByText('Proficient')).toBeInTheDocument();
  });

  it('offers a labelled data table alternative to the stacked bar', async () => {
    serve(everyStateProgress());
    renderWithClient(<CompetencyProgressView scope={scope} />);
    expect(await screen.findByRole('table', { name: /Count per state, out of 7 competencies/ })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: /State of each competency/ })).toBeInTheDocument();
    expect(screen.getByTestId('progress-bar')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByRole('list', { name: 'Legend' })).toHaveTextContent('Missing evidence: 1');
  });

  it('shows the raw backend state for a state this client does not know', async () => {
    const body = everyStateProgress();
    body.units[2] = unit('WELD-03', 'quarantined', false);
    serve(body);
    renderWithClient(<CompetencyProgressView scope={scope} />);
    const row = await screen.findByTestId('unit-WELD-03');
    expect(within(row).getAllByRole('cell')[0]).toHaveTextContent('quarantined');
  });

  it('refuses a response with a missing count instead of defaulting it to zero', async () => {
    const body = everyStateProgress() as Record<string, unknown>;
    const counts = { ...(body.counts as Record<string, number>) };
    delete counts.missing;
    body.counts = counts;
    expect(() => mapCompetencyProgress(body)).toThrow(CompetencyProgressShapeError);
    serve(body);
    renderWithClient(<CompetencyProgressView scope={scope} />);
    expect(await screen.findByTestId('progress-error')).toBeInTheDocument();
    expect(screen.queryByTestId('count-competent')).toBeNull();
  });

  it('refuses counts that do not partition the denominator', () => {
    const body = everyStateProgress();
    body.denominator = 9;
    expect(() => mapCompetencyProgress(body)).toThrow(CompetencyProgressShapeError);
  });

  it('shows the denied state for an ungranted capability', async () => {
    serve(refusal(403, 'COMPETENCY.CAPABILITY_NOT_GRANTED'));
    renderWithClient(<CompetencyProgressView scope={scope} />);
    expect(await screen.findByTestId('progress-denied')).toHaveTextContent('You do not have permission to do this.');
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('shows an error with a retry that reads again', async () => {
    serve(refusal(500, 'INTERNAL.UNEXPECTED'));
    const user = userEvent.setup();
    renderWithClient(<CompetencyProgressView scope={scope} />);
    await screen.findByTestId('progress-error');
    serve(everyStateProgress());
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: /7 competencies/ })).toBeInTheDocument();
  });

  it('is online-only: offline shows no saved copy', async () => {
    serve(everyStateProgress());
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    renderWithClient(<CompetencyProgressView scope={scope} />);
    expect(screen.getByText(/You are offline. Competency progress is shown online only/)).toBeInTheDocument();
    expect(screen.queryByTestId('count-competent')).toBeNull();
    await act(async () => {});
  });

  it('shows a loading skeleton while the projection loads', () => {
    mockGet.mockReturnValue(new Promise(() => {}));
    renderWithClient(<CompetencyProgressView scope={scope} />);
    expect(screen.getByLabelText('Loading competency progress')).toBeInTheDocument();
  });
});
