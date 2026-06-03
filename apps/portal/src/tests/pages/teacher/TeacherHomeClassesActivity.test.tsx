import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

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

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="errorstate">{title}</div>
}));

vi.mock('date-fns', () => ({
  format: () => 'Jan 1, 10:00 AM',
}));

import { ClassesAndActivity } from '@/pages/teacher/TeacherHomeClassesActivity';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultProps = {
  teacherClasses: [],
  recentActivity: [],
  activityError: null,
  classPerformance: [],
  classPerformanceError: null,
  pendingAssessments: [],
};

describe('ClassesAndActivity', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ClassesAndActivity {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders My Classes heading', () => {
    const { getByText } = wrap(<ClassesAndActivity {...defaultProps} />);
    expect(getByText('My Classes')).toBeTruthy();
  });

  it('shows no classes empty state', () => {
    const { getByText } = wrap(<ClassesAndActivity {...defaultProps} />);
    expect(getByText('No classes assigned yet')).toBeTruthy();
  });

  it('renders class cards when classes exist', () => {
    const classes = [
      { id: 'c1', name: 'Grade 10A', gradeLevel: 'Grade 10', subject: 'Math', studentCount: 30 }
    ];
    const { getByText } = wrap(<ClassesAndActivity {...defaultProps} teacherClasses={classes} />);
    expect(getByText('Grade 10A')).toBeTruthy();
  });

  it('renders recent activity when provided', () => {
    const activity = [
      { id: 'act1', action: 'graded', created_at: '2025-01-01T10:00:00Z', metadata: { description: 'Graded Quiz 1' } }
    ];
    const { getByText } = wrap(<ClassesAndActivity {...defaultProps} recentActivity={activity} />);
    expect(getByText('Graded Quiz 1')).toBeTruthy();
  });

  it('shows no recent activity message when empty', () => {
    const { getByText } = wrap(<ClassesAndActivity {...defaultProps} />);
    expect(getByText('No recent activity')).toBeTruthy();
  });

  it('renders error state when activity errors', () => {
    const { getByText } = wrap(
      <ClassesAndActivity {...defaultProps} activityError={new Error('Network error')} />
    );
    expect(getByText('Failed to load activity')).toBeTruthy();
  });

  it('renders pending assessments', () => {
    const assessments = [
      { id: 'a1', name: 'Midterm Exam', classes: { name: 'Grade 10A' }, subjects: { name: 'Math' } }
    ];
    const { getByText } = wrap(<ClassesAndActivity {...defaultProps} pendingAssessments={assessments} />);
    expect(getByText('Midterm Exam')).toBeTruthy();
  });

  it('shows all up to date when no pending assessments', () => {
    const { getByText } = wrap(<ClassesAndActivity {...defaultProps} />);
    expect(getByText('All assessments are up to date')).toBeTruthy();
  });
});
