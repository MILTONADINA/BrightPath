import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

  const badges = () => screen.getAllByTestId('badge').map((b) => b.textContent?.trim());

  it('with every prerequisite met marks the term Complete, counts assessments and students, and shows 60%', () => {
    wrap(<GradeReleaseChecklist {...defaultProps} />);
    expect(screen.getByText('Release Readiness Checklist')).toBeTruthy();
    expect(badges()).toEqual(['Complete', '5 assessments', 'In Progress', '120 students']);
    expect(screen.getByText('60%')).toBeTruthy();
    expect(screen.getByTestId('progress')).toHaveAttribute('value', '60');
  });

  it('with no current term marks the term Not Set while keeping the other items', () => {
    wrap(<GradeReleaseChecklist {...defaultProps} currentTerm={null} />);
    expect(badges()).toEqual(['Not Set', '5 assessments', 'In Progress', '120 students']);
  });

  it('with zero counts shows Not Set, None, Pending, 0 students and 0%', () => {
    wrap(
      <GradeReleaseChecklist
        currentTerm={null}
        totalCount={0}
        gradeStatsLength={0}
        totalStudents={0}
        progressPercent={0}
      />
    );
    expect(badges()).toEqual(['Not Set', 'None', 'Pending', '0 students']);
    expect(screen.getByText('0%')).toBeTruthy();
  });
});
