import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { AdvancedAnalyticsData } from '@/types/analytics';

const aa = vi.hoisted(() => ({
  data: undefined as AdvancedAnalyticsData | null | undefined,
  isLoading: false,
  error: null as Error | null,
}));

vi.mock('@/hooks/useAdvancedAnalytics', () => ({
  useAdvancedAnalytics: () => ({ data: aa.data, isLoading: aa.isLoading, error: aa.error }),
}));
vi.mock('@/components/analytics/ReviewCuesCard', () => ({ ReviewCuesCard: () => <section data-testid="review-cues" /> }));
vi.mock('@/components/analytics/StudentEngagementCard', () => ({ StudentEngagementCard: () => <section data-testid="engagement" /> }));
vi.mock('@/components/analytics/ClassComparisonCard', () => ({ ClassComparisonCard: () => <section data-testid="class-comparison" /> }));

import { StudentAnalytics } from '@/components/analytics/StudentAnalytics';

const overview: AdvancedAnalyticsData['overview'] = {
  totalStudents: 1234,
  newEnrollments: 17,
  withdrawals: 3,
  graduationRate: 88.5,
  completedCohort: 40,
  attendanceRate: 0,
  averageGPA: 0,
  collectionRate: 0,
  topPerformers: 0,
  passRate: 0,
};
const data: AdvancedAnalyticsData = {
  scope: { level: 'tenant', organizationId: null },
  overview,
  studentRankings: [],
};

function stat(title: string): HTMLElement {
  const value = screen.getByText(title).parentElement?.nextElementSibling?.firstElementChild;
  if (!(value instanceof HTMLElement)) throw new Error(`no value for ${title}`);
  return value;
}

beforeEach(() => {
  aa.data = data;
  aa.isLoading = false;
  aa.error = null;
});

describe('StudentAnalytics', () => {
  it('shows only a loading status while the overview loads', () => {
    aa.isLoading = true;
    aa.data = undefined;
    render(<StudentAnalytics />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('Total Students')).toBeNull();
  });

  it('shows the failure alert instead of any figures when the overview read fails', () => {
    aa.error = new Error('overview failed');
    render(<StudentAnalytics />);
    expect(screen.getByText('Failed to load student analytics')).toBeInTheDocument();
    expect(screen.queryByText('Total Students')).toBeNull();
    expect(screen.queryByTestId('class-comparison')).toBeNull();
  });

  it('renders the server overview figures, not fixed literals', () => {
    render(<StudentAnalytics />);
    expect(stat('Total Students')).toHaveTextContent(/^1,234$/);
    expect(stat('New Enrollments')).toHaveTextContent(/^17$/);
    expect(stat('Withdrawals')).toHaveTextContent(/^3$/);
    expect(stat('Graduation Rate')).toHaveTextContent(/^88.5%$/);
    expect(screen.getByText('of 40 who left in the last 12 months')).toBeInTheDocument();
    expect(screen.getByTestId('review-cues')).toBeInTheDocument();
    expect(screen.getByTestId('engagement')).toBeInTheDocument();
    expect(screen.getByTestId('class-comparison')).toBeInTheDocument();
  });

  it('shows a dash, not 0%, for graduation rate when no cohort has completed', () => {
    aa.data = { ...data, overview: { ...overview, graduationRate: null, completedCohort: 0 } };
    render(<StudentAnalytics />);
    expect(stat('Graduation Rate')).toHaveTextContent(/^—$/);
    expect(screen.getByText('No cohort has completed yet')).toBeInTheDocument();
  });

  it('shows dashes for every figure when no overview is available', () => {
    aa.data = null;
    render(<StudentAnalytics />);
    ['Total Students', 'New Enrollments', 'Withdrawals', 'Graduation Rate'].forEach((t) =>
      expect(stat(t)).toHaveTextContent(/^—$/),
    );
  });
});
