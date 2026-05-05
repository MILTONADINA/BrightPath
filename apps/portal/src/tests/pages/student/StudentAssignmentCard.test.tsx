import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, onClick, ...props }: any) => <div data-testid="card" onClick={onClick} {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

import { StudentAssignmentCard } from '@/pages/student/StudentAssignmentCard';
import { getStatusBadge, getDueDateDisplay } from '@/pages/student/StudentAssignmentCard.helpers';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
const pastDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

const baseAssignment = {
  id: 'a1',
  title: 'Test Assignment',
  due_date: futureDate,
  total_points: 100,
  course: { id: 'c1', name: 'Mathematics' },
  class_section: { name: 'Grade 10A' },
  my_submission: null,
};

describe('StudentAssignmentCard', () => {
  it('renders without crashing', () => {
    const onNavigate = vi.fn();
    const { container } = wrap(<StudentAssignmentCard assignment={baseAssignment} onNavigate={onNavigate} />);
    expect(container).toBeTruthy();
  });

  it('renders assignment title', () => {
    const onNavigate = vi.fn();
    const { getByText } = wrap(<StudentAssignmentCard assignment={baseAssignment} onNavigate={onNavigate} />);
    expect(getByText('Test Assignment')).toBeTruthy();
  });

  it('renders course name', () => {
    const onNavigate = vi.fn();
    const { getByText } = wrap(<StudentAssignmentCard assignment={baseAssignment} onNavigate={onNavigate} />);
    expect(getByText('Mathematics')).toBeTruthy();
  });

  it('calls onNavigate when clicked', () => {
    const onNavigate = vi.fn();
    const { getByTestId } = wrap(<StudentAssignmentCard assignment={baseAssignment} onNavigate={onNavigate} />);
    getByTestId('card').click();
    expect(onNavigate).toHaveBeenCalledWith('/student/assignments/a1');
  });

  it('shows submit button for unsubmitted assignment', () => {
    const onNavigate = vi.fn();
    const { getByText } = wrap(<StudentAssignmentCard assignment={baseAssignment} onNavigate={onNavigate} />);
    expect(getByText('Submit')).toBeTruthy();
  });

  it('renders graded submission with score', () => {
    const onNavigate = vi.fn();
    const assignment = {
      ...baseAssignment,
      my_submission: { status: 'graded', score: 85, grade: 'A' },
    };
    const { getByText } = wrap(<StudentAssignmentCard assignment={assignment} onNavigate={onNavigate} />);
    expect(getByText(/85\/100/)).toBeTruthy();
  });
});

describe('getStatusBadge', () => {
  it('returns null for undefined assignment', () => {
    expect(getStatusBadge(undefined)).toBeNull();
  });

  it('returns Not Started badge for no submission on future assignment', () => {
    const result = getStatusBadge({ ...baseAssignment, due_date: futureDate, my_submission: null });
    expect(result).toBeTruthy();
  });

  it('returns Missed badge for overdue without late submission', () => {
    const result = getStatusBadge({
      ...baseAssignment,
      due_date: pastDate,
      allow_late_submission: false,
      my_submission: null,
    });
    expect(result).toBeTruthy();
  });
});

describe('getDueDateDisplay', () => {
  it('renders for a future date', () => {
    const result = getDueDateDisplay(futureDate);
    expect(result).toBeTruthy();
  });

  it('renders for a past date', () => {
    const result = getDueDateDisplay(pastDate);
    expect(result).toBeTruthy();
  });
});
