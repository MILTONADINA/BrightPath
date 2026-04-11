import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />
}));

import { GradesSummaryCards } from '@/pages/student/GradesSummaryCards';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleStats = { average: 78, grade: 'B+', totalGrades: 12 };

describe('GradesSummaryCards', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<GradesSummaryCards overallStats={sampleStats} subjectCount={4} />);
    expect(container).toBeTruthy();
  });

  it('displays overall average', () => {
    const { getByText } = wrap(<GradesSummaryCards overallStats={sampleStats} subjectCount={4} />);
    expect(getByText('78%')).toBeTruthy();
  });

  it('displays overall grade', () => {
    const { getByText } = wrap(<GradesSummaryCards overallStats={sampleStats} subjectCount={4} />);
    expect(getByText('B+')).toBeTruthy();
  });

  it('displays total grades count', () => {
    const { getByText } = wrap(<GradesSummaryCards overallStats={sampleStats} subjectCount={4} />);
    expect(getByText('12')).toBeTruthy();
  });

  it('displays subject count', () => {
    const { getByText } = wrap(<GradesSummaryCards overallStats={sampleStats} subjectCount={4} />);
    expect(getByText(/4 subjects/)).toBeTruthy();
  });

  it('renders three cards', () => {
    const { getAllByTestId } = wrap(<GradesSummaryCards overallStats={sampleStats} subjectCount={4} />);
    expect(getAllByTestId('card').length).toBe(3);
  });

  it('renders progress bar for average', () => {
    const { getByTestId } = wrap(<GradesSummaryCards overallStats={sampleStats} subjectCount={4} />);
    expect(getByTestId('progress')).toBeTruthy();
  });
});
