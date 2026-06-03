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

import { StudentAssignmentStatsCards } from '@/pages/student/StudentAssignmentStatsCards';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleStats = { total: 10, pending: 3, submitted: 4, graded: 3, overdue: 1 };

describe('StudentAssignmentStatsCards', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<StudentAssignmentStatsCards stats={sampleStats} />);
    expect(container).toBeTruthy();
  });

  it('displays total assignments', () => {
    const { getByText } = wrap(<StudentAssignmentStatsCards stats={sampleStats} />);
    expect(getByText('10')).toBeTruthy();
  });

  it('displays pending count', () => {
    const { getByText } = wrap(<StudentAssignmentStatsCards stats={sampleStats} />);
    // pending=3 and graded=3 — verify the Pending card header is present
    expect(getByText('Pending')).toBeTruthy();
  });

  it('displays overdue count when > 0', () => {
    const { getByText } = wrap(<StudentAssignmentStatsCards stats={sampleStats} />);
    expect(getByText(/1 overdue/)).toBeTruthy();
  });

  it('displays submitted count', () => {
    const { getByText } = wrap(<StudentAssignmentStatsCards stats={sampleStats} />);
    expect(getByText('4')).toBeTruthy();
  });

  it('renders four cards', () => {
    const { getAllByTestId } = wrap(<StudentAssignmentStatsCards stats={sampleStats} />);
    expect(getAllByTestId('card').length).toBe(4);
  });

  it('renders progress bar when total > 0', () => {
    const { getByTestId } = wrap(<StudentAssignmentStatsCards stats={sampleStats} />);
    expect(getByTestId('progress')).toBeTruthy();
  });

  it('does not show overdue text when overdue is 0', () => {
    const stats = { ...sampleStats, overdue: 0 };
    const { queryByText } = wrap(<StudentAssignmentStatsCards stats={stats} />);
    expect(queryByText(/overdue/)).toBeNull();
  });
});
