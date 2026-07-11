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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table data-testid="table" {...props}>{children}</table>,
  TableBody: ({ children, ...props }: any) => <tbody {...props}>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children, ...props }: any) => <thead {...props}>{children}</thead>,
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
}));

vi.mock('date-fns', () => ({
  format: () => 'Jan 1, 10:00 AM',
}));

vi.mock('@/types/database', () => ({}));

import { SubmissionsTable } from '@/pages/teacher/SubmissionsTable';

const makeSubmission = (overrides = {}) => ({
  id: 'sub1',
  status: 'submitted' as const,
  is_late: false,
  submitted_at: '2025-01-01T10:00:00Z',
  score: null,
  grade: null,
  files: [],
  student: {
    profile: { full_name: 'Bob Smith' },
    admission_number: 'ADM002',
  },
  ...overrides,
});

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SubmissionsTable', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <SubmissionsTable
        submissions={[makeSubmission()]}
        totalPoints={100}
        total={30}
        assignmentId="a1"
        onNavigate={vi.fn()}
        onGrade={vi.fn()}
        onReturn={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders Submissions heading', () => {
    const { getByText } = wrap(
      <SubmissionsTable
        submissions={[makeSubmission()]}
        totalPoints={100}
        total={30}
        assignmentId="a1"
        onNavigate={vi.fn()}
        onGrade={vi.fn()}
        onReturn={vi.fn()}
      />
    );
    expect(getByText('Submissions')).toBeTruthy();
  });

  it('renders student name from nested profile shape', () => {
    const { getByText } = wrap(
      <SubmissionsTable
        submissions={[makeSubmission()]}
        totalPoints={100}
        total={30}
        assignmentId="a1"
        onNavigate={vi.fn()}
        onGrade={vi.fn()}
        onReturn={vi.fn()}
      />
    );
    expect(getByText('Bob Smith')).toBeTruthy();
  });

  it('renders flat student_name returned by the backend (no nested student)', () => {
    const { getByText, queryByText } = wrap(
      <SubmissionsTable
        submissions={[
          makeSubmission({ student: undefined, student_name: 'Grace Mensah' }),
        ]}
        totalPoints={100}
        total={30}
        assignmentId="a1"
        onNavigate={vi.fn()}
        onGrade={vi.fn()}
        onReturn={vi.fn()}
      />
    );
    expect(getByText('Grace Mensah')).toBeTruthy();
    expect(queryByText('Unknown')).toBeNull();
  });

  it('shows Submitted badge for submitted status', () => {
    const { getAllByText } = wrap(
      <SubmissionsTable
        submissions={[makeSubmission({ status: 'submitted' })]}
        totalPoints={100}
        total={30}
        assignmentId="a1"
        onNavigate={vi.fn()}
        onGrade={vi.fn()}
        onReturn={vi.fn()}
      />
    );
    expect(getAllByText('Submitted').length).toBeGreaterThan(0);
  });

  it('shows Graded badge for graded status', () => {
    const { getByText } = wrap(
      <SubmissionsTable
        submissions={[makeSubmission({ status: 'graded', score: 85 })]}
        totalPoints={100}
        total={30}
        assignmentId="a1"
        onNavigate={vi.fn()}
        onGrade={vi.fn()}
        onReturn={vi.fn()}
      />
    );
    expect(getByText('Graded')).toBeTruthy();
  });

  it('renders score when present', () => {
    const { getByText } = wrap(
      <SubmissionsTable
        submissions={[makeSubmission({ score: 85 })]}
        totalPoints={100}
        total={30}
        assignmentId="a1"
        onNavigate={vi.fn()}
        onGrade={vi.fn()}
        onReturn={vi.fn()}
      />
    );
    expect(getByText(/85\/100/)).toBeTruthy();
  });

  it('shows empty state when no submissions', () => {
    const { getByText } = wrap(
      <SubmissionsTable
        submissions={[]}
        totalPoints={100}
        total={30}
        assignmentId="a1"
        onNavigate={vi.fn()}
        onGrade={vi.fn()}
        onReturn={vi.fn()}
      />
    );
    expect(getByText('No submissions found')).toBeTruthy();
  });
});
