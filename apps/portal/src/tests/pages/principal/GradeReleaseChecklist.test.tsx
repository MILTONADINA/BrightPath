import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ ...props }: any) => <div data-testid="progress" {...props} />,
}));

import { GradeReleaseChecklist } from '@/pages/principal/GradeReleaseChecklist';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('GradeReleaseChecklist', () => {
  const defaultProps = {
    currentTerm: { id: 't1', name: 'Term 1' },
    totalCount: 5,
    gradeStatsLength: 3,
    totalStudents: 120,
    progressPercent: 60,
  };

  it('renders without crashing', () => {
    const { container } = wrap(<GradeReleaseChecklist {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders with no current term', () => {
    const { container } = wrap(<GradeReleaseChecklist {...defaultProps} currentTerm={null} />);
    expect(container).toBeTruthy();
  });

  it('renders with zero counts', () => {
    const { container } = wrap(
      <GradeReleaseChecklist
        currentTerm={null}
        totalCount={0}
        gradeStatsLength={0}
        totalStudents={0}
        progressPercent={0}
      />
    );
    expect(container).toBeTruthy();
  });
});
