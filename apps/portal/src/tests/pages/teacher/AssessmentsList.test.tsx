import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="select-content" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid="select-item" data-value={value} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder, ...props }: any) => <span data-testid="select-value" {...props}>{placeholder}</span>,
}));

import { AssessmentsList } from '@/pages/teacher/AssessmentsList';
import type { Assessment } from '@/pages/teacher/AssessmentsList';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultProps = {
  filteredAssessments: [],
  searchQuery: '',
  onSearchChange: vi.fn(),
  statusFilter: 'all',
  onStatusFilterChange: vi.fn(),
  onDelete: vi.fn(),
  onCreateClick: vi.fn(),
};

const sampleAssessment: Assessment = {
  id: 'a1',
  title: 'Mid-term Exam',
  assessment_type: 'exam',
  total_marks: 100,
  created_at: '2026-01-01T00:00:00Z',
  due_date: '2026-01-15T00:00:00Z',
  is_published: false,
  subjects: { id: 's1', name: 'Math', code: 'MTH' },
  classes: { id: 'c1', name: 'Grade 5A' },
};

describe('AssessmentsList', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AssessmentsList {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders empty state when no assessments', () => {
    const { getByText } = wrap(<AssessmentsList {...defaultProps} />);
    expect(getByText('No assessments created yet')).toBeTruthy();
  });

  it('renders assessments when provided', () => {
    const { getByText } = wrap(
      <AssessmentsList {...defaultProps} filteredAssessments={[sampleAssessment]} />
    );
    expect(getByText('Mid-term Exam')).toBeTruthy();
  });

  it('shows 0 assessments count in description', () => {
    const { getByText } = wrap(<AssessmentsList {...defaultProps} />);
    expect(getByText('0 assessments')).toBeTruthy();
  });
});
