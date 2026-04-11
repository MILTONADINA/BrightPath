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
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

import { KCSEGradeDistribution } from '@/pages/secondary/KCSEGradeDistribution';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const gradeDistribution = [
  { grade: 'A', plain: 5, count: 8 },
  { grade: 'B+', plain: 3, count: 28 },
  { grade: 'C', plain: -1, count: 18 },
];

describe('KCSEGradeDistribution', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <KCSEGradeDistribution gradeDistribution={gradeDistribution} totalCandidates={185} />
    );
    expect(container).toBeTruthy();
  });

  it('renders with empty grade distribution', () => {
    const { container } = wrap(
      <KCSEGradeDistribution gradeDistribution={[]} totalCandidates={0} />
    );
    expect(container).toBeTruthy();
  });

  it('renders all grade items', () => {
    const { container } = wrap(
      <KCSEGradeDistribution gradeDistribution={gradeDistribution} totalCandidates={100} />
    );
    expect(container.querySelectorAll('[data-testid="badge"]').length).toBeGreaterThan(0);
  });
});
