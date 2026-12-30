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
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: () => <hr data-testid="separator" />
}));

import { StudentAssignmentInfo, StudentAssignmentSidebar } from '@/pages/student/StudentAssignmentInfo';
import type { StudentAssignmentView, StudentSubmissionView } from '@/pages/student/types';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

const assignment: StudentAssignmentView = {
  id: 'a1',
  title: 'Math Homework',
  status: 'published',
  description: 'Complete pages 10-15',
  instructions: 'Show all working',
  due_date: futureDate,
  total_points: 50,
  passing_points: 25,
  assignment_type: 'homework',
  allow_late_submission: false,
  allow_resubmission: true,
  files: [],
  course: { name: 'Mathematics' },
  class_section: { name: 'Grade 10A' },
  created_by_profile: { full_name: 'Mr. Smith' },
};

describe('StudentAssignmentInfo', () => {
  it('marks an unsubmitted, not-overdue assignment Not Started with the outline badge', () => {
    const { getByTestId } = wrap(
      <StudentAssignmentInfo assignment={assignment} submission={null} isOverdue={false} />
    );
    expect(getByTestId('badge')).toHaveTextContent(/^Not Started$/);
    expect(getByTestId('badge')).toHaveAttribute('variant', 'outline');
  });

  it('renders assignment title', () => {
    const { getByText } = wrap(
      <StudentAssignmentInfo assignment={assignment} submission={null} isOverdue={false} />
    );
    expect(getByText('Math Homework')).toBeTruthy();
  });

  it('renders description', () => {
    const { getByText } = wrap(
      <StudentAssignmentInfo assignment={assignment} submission={null} isOverdue={false} />
    );
    expect(getByText('Complete pages 10-15')).toBeTruthy();
  });

  it('renders instructions', () => {
    const { getByText } = wrap(
      <StudentAssignmentInfo assignment={assignment} submission={null} isOverdue={false} />
    );
    expect(getByText('Show all working')).toBeTruthy();
  });

  it('shows a submitted submission as submitted with the secondary badge', () => {
    const submission: StudentSubmissionView = { id: 'sub1', status: 'submitted', submission_text: 'My answer', files: [] };
    const { getByTestId } = wrap(
      <StudentAssignmentInfo assignment={assignment} submission={submission} isOverdue={false} />
    );
    expect(getByTestId('badge')).toHaveTextContent(/^submitted$/);
    expect(getByTestId('badge')).toHaveAttribute('variant', 'secondary');
  });

  it('marks an overdue unsubmitted assignment Not Started with the destructive badge', () => {
    const { getByTestId } = wrap(
      <StudentAssignmentInfo assignment={assignment} submission={null} isOverdue={true} />
    );
    expect(getByTestId('badge')).toHaveTextContent(/^Not Started$/);
    expect(getByTestId('badge')).toHaveAttribute('variant', 'destructive');
  });
});

describe('StudentAssignmentSidebar', () => {
  it('shows time remaining and that late submissions are not allowed when not overdue', () => {
    const { getByText, queryByText } = wrap(
      <StudentAssignmentSidebar assignment={assignment} isOverdue={false} />
    );
    expect(getByText(/remaining$/)).toBeInTheDocument();
    expect(queryByText(/^Overdue by/)).toBeNull();
    expect(getByText('Not Allowed')).toBeInTheDocument();
  });

  it('renders due date section', () => {
    const { getByText } = wrap(
      <StudentAssignmentSidebar assignment={assignment} isOverdue={false} />
    );
    expect(getByText('Due Date')).toBeTruthy();
  });

  it('renders points', () => {
    const { getByText } = wrap(
      <StudentAssignmentSidebar assignment={assignment} isOverdue={false} />
    );
    expect(getByText('50')).toBeTruthy();
  });

  it('shows Overdue by instead of time remaining when overdue', () => {
    const { getByText, queryByText } = wrap(
      <StudentAssignmentSidebar assignment={assignment} isOverdue={true} />
    );
    expect(getByText(/^Overdue by/)).toBeInTheDocument();
    expect(queryByText(/remaining$/)).toBeNull();
  });
});
