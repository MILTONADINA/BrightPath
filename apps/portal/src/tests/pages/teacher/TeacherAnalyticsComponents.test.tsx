import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: (props: any) => <div data-testid="progress" />
}));

import {
  OverallStatsCards,
  AssignmentCompletionCard,
  ClassPerformanceCard,
} from '@/pages/teacher/TeacherAnalyticsComponents';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('OverallStatsCards', () => {
  const stats = { avgScore: 78, avgPassRate: 85, totalStudents: 120, totalAssessments: 10 };

  it('renders without crashing', () => {
    const { container } = wrap(<OverallStatsCards stats={stats} />);
    expect(container).toBeTruthy();
  });

  it('renders total students count', () => {
    const { getByText } = wrap(<OverallStatsCards stats={stats} />);
    expect(getByText('120')).toBeTruthy();
  });

  it('renders average score', () => {
    const { getByText } = wrap(<OverallStatsCards stats={stats} />);
    expect(getByText('78%')).toBeTruthy();
  });

  it('renders pass rate', () => {
    const { getByText } = wrap(<OverallStatsCards stats={stats} />);
    expect(getByText('85%')).toBeTruthy();
  });

  it('renders assessments count', () => {
    const { getByText } = wrap(<OverallStatsCards stats={stats} />);
    expect(getByText('10')).toBeTruthy();
  });
});

describe('AssignmentCompletionCard', () => {
  const stats = { total: 20, graded: 15, submitted: 3, overdue: 2 };

  it('renders without crashing', () => {
    const { container } = wrap(<AssignmentCompletionCard stats={stats} />);
    expect(container).toBeTruthy();
  });

  it('renders Assignment Completion heading', () => {
    const { getByText } = wrap(<AssignmentCompletionCard stats={stats} />);
    expect(getByText('Assignment Completion')).toBeTruthy();
  });

  it('renders total assignments', () => {
    const { getByText } = wrap(<AssignmentCompletionCard stats={stats} />);
    expect(getByText('20')).toBeTruthy();
  });

  it('renders graded count', () => {
    const { getByText } = wrap(<AssignmentCompletionCard stats={stats} />);
    expect(getByText('15')).toBeTruthy();
  });

  it('renders overdue count', () => {
    const { getByText } = wrap(<AssignmentCompletionCard stats={stats} />);
    expect(getByText('2')).toBeTruthy();
  });
});

describe('ClassPerformanceCard', () => {
  const perfData = [
    {
      classId: 'c1',
      className: 'Grade 10A',
      courseName: 'Mathematics',
      courseCode: 'MTH101',
      studentCount: 35,
      averageScore: 72,
      passRate: 80,
      totalAssessments: 5,
      submissionRate: 90,
    },
  ];

  it('renders without crashing', () => {
    const { container } = wrap(<ClassPerformanceCard filteredPerformance={perfData} />);
    expect(container).toBeTruthy();
  });

  it('renders Class Performance heading', () => {
    const { getByText } = wrap(<ClassPerformanceCard filteredPerformance={perfData} />);
    expect(getByText('Class Performance')).toBeTruthy();
  });

  it('renders class name', () => {
    const { getByText } = wrap(<ClassPerformanceCard filteredPerformance={perfData} />);
    expect(getByText('Grade 10A')).toBeTruthy();
  });

  it('renders course name', () => {
    const { getByText } = wrap(<ClassPerformanceCard filteredPerformance={perfData} />);
    expect(getByText(/Mathematics/)).toBeTruthy();
  });

  it('shows empty state when no data', () => {
    const { getByText } = wrap(<ClassPerformanceCard filteredPerformance={[]} />);
    expect(getByText('No performance data available yet')).toBeTruthy();
  });
});
