/**
 * FR-004 (BP-BLUEPRINT-0727-001): salary figures publish only under a lawful,
 * minimized purpose and disclosure threshold; identifiable aggregates are
 * suppressed; industries use their separately authorized field; an
 * unsupported complete-population claim does not publish.
 */
import { describe, it, expect, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { EmploymentReportBody } from '@/pages/alumni/outcomes/EmploymentReportBody';
import { nonresponseSentence } from '@/pages/alumni/outcomes/EmploymentReportBody.helpers';
import { hiddenText } from '@/pages/alumni/outcomes/CountTable.helpers';
import { employmentFixture, renderWithProviders } from './outcome-test-utils';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => null, hasAnyRole: () => false }) }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

describe('FR-004 salary, suppression and separately authorized fields', () => {
  it('salary is Not measured and no salary figure is rendered', () => {
    renderWithProviders(<EmploymentReportBody report={employmentFixture()} />);
    expect(screen.getByTestId('salary-not-measured')).toHaveTextContent('Salary: Not measured');
    expect(screen.queryByText(/average salary|median salary/i)).not.toBeInTheDocument();
  });

  it('industries come from their own consented table and suppressed industries carry no number', () => {
    renderWithProviders(<EmploymentReportBody report={employmentFixture()} />);
    const table = screen.getByRole('table', { name: 'Industries (separately consented field)' });
    const mining = within(table).getByRole('row', { name: /Mining/ });
    expect(mining).toHaveTextContent('Hidden (fewer than 10 people)');
    expect(mining).toHaveAttribute('data-suppressed', 'true');
    const retail = within(table).getByRole('row', { name: /Retail/ });
    expect(retail).toHaveTextContent('Hidden (protects a group of fewer than 10 people)');
  });

  it('a suppressed cohort shows no denominator, no categories and no nonresponse figure', () => {
    const report = employmentFixture({ coverage: 'SUPPRESSED', denominator: null, categories: [], industries: [] });
    renderWithProviders(<EmploymentReportBody report={report} />);
    expect(screen.getByRole('status')).toHaveTextContent('Hidden: this cohort has fewer than 10 people');
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(nonresponseSentence(report)).toBeNull();
  });

  it('a suppressed nonresponse cell is not turned into a number', () => {
    const report = employmentFixture({
      categories: [
        { key: 'EMPLOYED', count: 150, suppressed: false, reason: null },
        { key: 'NONRESPONSE', count: null, suppressed: true, reason: 'BELOW_MIN_COHORT' },
        { key: 'GRANT_ABSENT', count: null, suppressed: true, reason: 'COMPLEMENTARY' },
      ],
    });
    renderWithProviders(<EmploymentReportBody report={report} />);
    expect(nonresponseSentence(report)).toBeNull();
    expect(screen.getByText(/Nonresponse: Hidden/)).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('hidden text distinguishes below-threshold from complementary suppression', () => {
    expect(hiddenText({ key: 'a', count: null, suppressed: true, reason: 'BELOW_MIN_COHORT' })).toBe('Hidden (fewer than 10 people)');
    expect(hiddenText({ key: 'b', count: null, suppressed: true, reason: 'COMPLEMENTARY' })).toMatch(/protects a group/);
  });
});
