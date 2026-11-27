/**
 * US-91.6 (BP-BLUEPRINT-0615-AC-001): the dashboard stays truthful with
 * unassessed or invalidated evidence.
 *   Given a learner with competent, unassessed, pending and invalidated units
 *   When the learner opens the competency dashboard
 *   Then it shows the exact denominator, rule/source version and a separate count per state
 *   And missing entries are not counted as assessed failures
 *   And a programme with zero units shows "no competencies defined" instead of a percentage
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const mockGet = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));
vi.mock('@/hooks/queries/useTertiaryTVET', () => ({
  useCompetencyUnits: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
}));
const legacy = vi.hoisted(() => ({ assessments: [] as unknown[] }));
vi.mock('@/hooks/useTvet', () => ({
  useCompetencyUnits: () => ({ data: [], isLoading: false, error: null }),
  useCompetencyAssessments: () => ({ data: legacy.assessments, isLoading: false, error: null }),
  useIndustryAttachments: () => ({ data: [], isLoading: false, error: null }),
}));

vi.mock('@/components/tvet/TradeList', () => ({ TradeList: () => null }));
vi.mock('@/components/tvet/PartnerList', () => ({ PartnerList: () => null }));

import CompetencySummaryPage from '../CompetencySummaryPage';
import TVETDashboard from '../TVETDashboard';
import { ORG, PROGRAM, RULE_ID, STUDENT, renderWithClient } from '../competency-attempts/competency-test-fixtures';

const FORMULA = 'percentage = floor(1000 * competent / denominator) / 10; null when denominator is 0';

function row(key: string, state: string, competent: boolean) {
  return {
    unitKey: key,
    unitVersionId: `uv-${key}`,
    state,
    result: state === 'assessed' ? 'Proficient' : null,
    competent,
    derivation: { ruleVersionId: RULE_ID, componentOutcomeIds: [] },
  };
}

/** Two competent, one unassessed, one pending, one invalidated: denominator 5. */
const MIXED = {
  denominator: 5,
  ruleVersionIds: [RULE_ID],
  counts: { competent: 2, notYetCompetent: 0, unassessed: 1, missing: 0, pending: 1, conflicted: 0, invalidated: 1 },
  percentage: 40,
  formula: FORMULA,
  emptyReason: null,
  snapshotAt: '2026-11-12T08:00:00.000Z',
  units: [
    row('ELEC-01', 'assessed', true),
    row('ELEC-02', 'assessed', true),
    row('ELEC-03', 'unassessed', false),
    row('ELEC-04', 'pending', false),
    row('ELEC-05', 'invalidated', false),
  ],
  page: 1,
  limit: 50,
  total: 5,
};

const EMPTY = {
  denominator: 0,
  ruleVersionIds: [],
  counts: { competent: 0, notYetCompetent: 0, unassessed: 0, missing: 0, pending: 0, conflicted: 0, invalidated: 0 },
  percentage: null,
  formula: FORMULA,
  emptyReason: 'no_competencies_defined',
  snapshotAt: '2026-11-12T08:00:00.000Z',
  units: [],
  page: 1,
  limit: 50,
  total: 0,
};

function openDashboard(body: unknown) {
  mockGet.mockResolvedValue({ data: body });
  return renderWithClient(
    <MemoryRouter initialEntries={[`/tvet/competency-summary?studentId=${STUDENT}&programId=${PROGRAM}`]}>
      <CompetencySummaryPage />
    </MemoryRouter>,
  );
}

const count = (key: string) => within(screen.getByTestId(`count-${key}`)).getAllByRole('cell')[0];

describe('US-91.6 progress with complete denominators and truthful states', () => {
  beforeEach(() => {
    mockGet.mockReset();
    legacy.assessments = [];
  });

  it('shows the exact denominator, the rule version and a separate count per state', async () => {
    openDashboard(MIXED);
    expect(await screen.findByRole('heading', { name: `5 competencies - rule ${RULE_ID}` })).toBeInTheDocument();
    expect(count('competent')).toHaveTextContent('2');
    expect(count('unassessed')).toHaveTextContent('1');
    expect(count('pending')).toHaveTextContent('1');
    expect(count('invalidated')).toHaveTextContent('1');
    expect(screen.getByTestId('count-denominator')).toHaveTextContent('5');
    expect(screen.getByTestId('progress-formula')).toHaveTextContent(FORMULA);
  });

  it('does not count unassessed, pending or invalidated units as assessed failures', async () => {
    openDashboard(MIXED);
    await screen.findByTestId('count-notYetCompetent');
    expect(count('notYetCompetent')).toHaveTextContent('0');
    for (const key of ['ELEC-03', 'ELEC-04', 'ELEC-05']) {
      expect(within(screen.getByTestId(`unit-${key}`)).queryByText('Not yet competent')).toBeNull();
    }
    expect(screen.getByTestId('progress-percentage')).toHaveTextContent('40% competent (2 of 5)');
  });

  it('shows "No competencies defined for this programme" and no percentage for zero units', async () => {
    openDashboard(EMPTY);
    expect(await screen.findByText('No competencies defined for this programme')).toBeInTheDocument();
    expect(screen.queryByTestId('progress-percentage')).toBeNull();
    expect(screen.queryByText(/%/)).toBeNull();
  });

  it('the TVET dashboard no longer shows a competent-of-assessments rate', () => {
    legacy.assessments = [
      { id: 'a1', overall_result: 'competent', competency_units: { unit_title: 'U1' } },
      { id: 'a2', overall_result: 'not_yet_competent', competency_units: { unit_title: 'U2' } },
    ];
    renderWithClient(
      <MemoryRouter>
        <TVETDashboard />
      </MemoryRouter>,
    );
    expect(screen.queryByText('Competency Rate')).toBeNull();
    expect(screen.queryByText(/\d+%/)).toBeNull();
    expect(screen.queryByText(/competent of/)).toBeNull();
    expect(screen.getByText('Competent Results Recorded')).toBeInTheDocument();
  });
});
