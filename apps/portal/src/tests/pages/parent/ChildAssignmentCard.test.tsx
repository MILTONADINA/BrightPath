import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Use real date-fns — dates chosen to be deterministic relative to test run
vi.mock('date-fns', async () => {
  const actual = await vi.importActual('date-fns');
  return { ...actual };
});

vi.mock('@/types/database', () => ({}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="card-title" {...p}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...p }: any) => <span data-testid="badge" data-variant={variant} {...p}>{children}</span>,
}));

import { ChildAssignmentCard } from '@/pages/parent/ChildAssignmentCard';
import { getStatusInfo, getDueInfo } from '@/pages/parent/ChildAssignmentCard.helpers';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const futureDate = '2099-12-31';
const pastDate = '2020-01-01';

const baseAssignment = {
  id: 'a1',
  title: 'Math Homework',
  description: 'Complete pages 10-15',
  due_date: futureDate,
  total_points: 50,
  course: { name: 'Mathematics' },
  class_section: { name: 'Grade 7A' },
  child_submission: null,
};

describe('ChildAssignmentCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ChildAssignmentCard assignment={baseAssignment} />);
    expect(container).toBeTruthy();
  });

  it('renders assignment title', () => {
    wrap(<ChildAssignmentCard assignment={baseAssignment} />);
    expect(screen.getByText('Math Homework')).toBeTruthy();
  });

  it('renders course and class section', () => {
    wrap(<ChildAssignmentCard assignment={baseAssignment} />);
    expect(screen.getByText(/Mathematics/)).toBeTruthy();
    expect(screen.getByText(/Grade 7A/)).toBeTruthy();
  });

  it('renders assignment description', () => {
    wrap(<ChildAssignmentCard assignment={baseAssignment} />);
    expect(screen.getByText('Complete pages 10-15')).toBeTruthy();
  });

  it('renders total points', () => {
    wrap(<ChildAssignmentCard assignment={baseAssignment} />);
    expect(screen.getByText('50 points')).toBeTruthy();
  });

  it('renders status badge', () => {
    wrap(<ChildAssignmentCard assignment={baseAssignment} />);
    const badges = screen.getAllByTestId('badge');
    expect(badges.length).toBeGreaterThan(0);
  });

  it('shows Submitted badge when submitted', () => {
    wrap(
      <ChildAssignmentCard
        assignment={{
          ...baseAssignment,
          child_submission: { status: 'submitted', score: null, grade: null },
        }}
      />
    );
    expect(screen.getByText('Submitted')).toBeTruthy();
  });

  it('shows Graded badge with score', () => {
    wrap(
      <ChildAssignmentCard
        assignment={{
          ...baseAssignment,
          child_submission: { status: 'graded', score: 45, grade: 'A' },
        }}
      />
    );
    expect(screen.getByText(/Graded/)).toBeTruthy();
    expect(screen.getByText(/45\/50/)).toBeTruthy();
  });
});

describe('getStatusInfo', () => {
  it('returns Overdue for past date with no submission', () => {
    const result = getStatusInfo(null, pastDate);
    expect(result.label).toBe('Overdue');
    expect(result.variant).toBe('destructive');
  });

  it('returns Not Started for future date with no submission', () => {
    const result = getStatusInfo(null, futureDate);
    expect(result.label).toBe('Not Started');
    expect(result.variant).toBe('outline');
  });

  it('returns Submitted for submitted status', () => {
    const result = getStatusInfo({ status: 'submitted', score: null, grade: null }, futureDate);
    expect(result.label).toBe('Submitted');
    expect(result.variant).toBe('default');
  });

  it('returns Graded label with score', () => {
    const result = getStatusInfo({ status: 'graded', score: 42, grade: 'B+' }, futureDate);
    expect(result.label).toContain('Graded');
    expect(result.label).toContain('42');
    expect(result.label).toContain('B+');
  });

  it('returns In Progress for in_progress status with future date', () => {
    const result = getStatusInfo({ status: 'in_progress', score: null, grade: null }, futureDate);
    expect(result.label).toBe('In Progress');
    expect(result.variant).toBe('secondary');
  });

  it('returns Needs Revision for returned status', () => {
    const result = getStatusInfo({ status: 'returned', score: null, grade: null }, futureDate);
    expect(result.label).toBe('Needs Revision');
  });
});

describe('getDueInfo', () => {
  it('returns overdue message for past date', () => {
    const result = getDueInfo(pastDate);
    expect(result.urgent).toBe(true);
    expect(result.text).toContain('Overdue');
  });

  it('returns formatted date for far future', () => {
    const result = getDueInfo(futureDate);
    expect(result.urgent).toBe(false);
  });
});
