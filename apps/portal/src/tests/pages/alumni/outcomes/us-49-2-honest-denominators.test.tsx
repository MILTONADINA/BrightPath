/**
 * US-49.2 (BP-BLUEPRINT-0727-AC-001) portal journey: an employment cohort
 * with nonrespondents reports nonresponse distinctly against the approved
 * denominator, suppresses identifying cells, binds cohort, period,
 * provenance and selection-bias limits, keeps industries in their own
 * field, and never publishes a complete-population claim.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, within } from '@testing-library/react';
import EmploymentOutcomesReport from '@/pages/alumni/outcomes/EmploymentOutcomesReport';
import { authAdmin, COHORT, employmentFixture, ORG, renderWithProviders } from './outcome-test-utils';

const auth = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth.current }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

import { backendApi } from '@/lib/api/backendApi';
const get = backendApi.get as unknown as ReturnType<typeof vi.fn>;

beforeEach(() => {
  auth.current = authAdmin;
  vi.clearAllMocks();
});

describe('US-49.2 employment and salary outcomes use honest denominators', () => {
  it('a staff member chooses a cohort and reads an honest, suppressed, bounded report', async () => {
    const cohort = {
      id: COHORT, purpose: 'RESEARCH', period_start: '2025-01-01', period_end: '2025-12-31',
      graduation_year_from: 2020, graduation_year_to: 2024,
    };
    get.mockImplementation(async (url: string) =>
      url === '/alumni/outcomes/cohorts'
        ? { data: { data: [cohort], next_cursor: null } }
        : { data: employmentFixture() },
    );
    renderWithProviders(<EmploymentOutcomesReport />, '/alumni/outcomes/employment');

    // Given no cohort chosen: no request and an explicit empty state.
    expect(screen.getByText('Nothing to show yet')).toBeInTheDocument();
    const reportReads = () => get.mock.calls.filter(([url]) => url === '/alumni/outcomes/employment');
    expect(reportReads()).toHaveLength(0);

    // When I choose the frozen cohort that includes nonrespondents.
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Frozen cohort' }));
    fireEvent.click(await screen.findByRole('option', { name: /graduates 2020 to 2024/ }));

    // Then the report binds cohort, period, provenance and selection-bias limits.
    expect(await screen.findByText(/Graduate tracer survey 2025 v2/)).toBeInTheDocument();
    expect(screen.getByText(/Respondents skew toward alumni living in Nairobi/)).toBeInTheDocument();
    expect(reportReads()[0][1].params).toEqual({ organization_id: ORG, cohort_id: COHORT });

    // And nonresponse is reported distinctly within the approved denominator.
    const status = screen.getByRole('table', { name: 'Employment status (approved denominator)' });
    expect(within(status).getByRole('row', { name: /Did not respond/ })).toHaveTextContent('138');
    expect(within(status).getByRole('row', { name: /Did not respond/ })).toHaveTextContent('69%');
    expect(screen.getByText('200 people in the approved cohort')).toBeInTheDocument();

    // And identifying cells are suppressed with no number.
    expect(within(status).getByRole('row', { name: /No consent/ })).toHaveTextContent('Hidden (fewer than 10 people)');

    // And industries use their separately authorized field.
    expect(screen.getByRole('table', { name: 'Industries (separately consented field)' })).toBeInTheDocument();

    // And salary is not measured; no complete-population claim is published.
    expect(screen.getByTestId('salary-not-measured')).toHaveTextContent('Not measured');
    expect(screen.queryByText(/complete population/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Coverage is partial/)).toBeInTheDocument();
  });
});
