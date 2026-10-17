import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/hooks/useRoleHierarchy', () => ({
  useRoleHierarchy: () => ({
    isHODOfDepartment: () => false,
    hasRole: () => false,
    canVerifyGrades: () => false,
    canReleaseGrades: () => false,
  }),
}));

vi.mock('@/lib/api/grades', () => ({
  updateAssessmentWorkflow: vi.fn().mockResolvedValue({}),
  rejectAssessmentWithNotification: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, size, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="workflow-dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, value, onChange, placeholder, rows, ...props }: any) => (
    <textarea id={id} value={value} onChange={onChange} placeholder={placeholder} rows={rows} {...props} />
  ),
}));

vi.mock('@/components/grades/GradeRejectionDialog', () => ({
  GradeRejectionDialog: ({ open }: any) => open ? <div data-testid="rejection-dialog" /> : null,
}));

import { GradeEntryForm } from '@/components/grades/GradeEntryForm';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const makeAssessment = (status: string) => ({
  workflow_status: status,
  course_id: 'course-1',
  courses: { department_id: 'dept-1' },
});

describe('GradeEntryForm', () => {
  it('renders the card', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('draft')} assessmentId="a1" />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Workflow Status title', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('draft')} assessmentId="a1" />);
    expect(screen.getByText('Workflow Status')).toBeTruthy();
  });

  it('shows Current status description', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('draft')} assessmentId="a1" />);
    expect(screen.getByText('Current status of this assessment')).toBeTruthy();
  });

  it('shows Draft status text', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('draft')} assessmentId="a1" />);
    expect(screen.getAllByText('Draft').length).toBeGreaterThan(0);
  });

  it('shows Draft description', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('draft')} assessmentId="a1" />);
    expect(screen.getAllByText('Grades being entered').length).toBeGreaterThan(0);
  });

  it('shows Submitted status text', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('submitted')} assessmentId="a1" />);
    expect(screen.getAllByText('Submitted').length).toBeGreaterThan(0);
  });

  it('shows Submitted description', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('submitted')} assessmentId="a1" />);
    expect(screen.getAllByText('Awaiting HOD verification').length).toBeGreaterThan(0);
  });

  it('shows the canonical verified status text', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('verified')} assessmentId="a1" />);
    expect(screen.getAllByText('HOD Verified').length).toBeGreaterThan(0);
  });

  it('maps the backend published state to the submitted workflow view', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('published')} assessmentId="a1" />);
    expect(screen.getAllByText('Submitted').length).toBeGreaterThan(0);
  });

  it('shows Released status text', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('released')} assessmentId="a1" />);
    expect(screen.getByText('Released')).toBeTruthy();
  });

  it('shows Released description', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('released')} assessmentId="a1" />);
    expect(screen.getByText('Visible to students')).toBeTruthy();
  });

  it('hides workflow actions when status is released', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('released')} assessmentId="a1" />);
    // GradeWorkflowActions should not render for released status
    expect(screen.queryByText('Submit for Review')).toBeNull();
  });

  it('renders card header', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('draft')} assessmentId="a1" />);
    expect(screen.getByTestId('card-header')).toBeTruthy();
  });

  it('renders card content', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('draft')} assessmentId="a1" />);
    expect(screen.getByTestId('card-content')).toBeTruthy();
  });

  it('states that verified grades await an authorized release action', () => {
    wrap(<GradeEntryForm assessment={makeAssessment('verified')} assessmentId="a1" />);
    expect(screen.getAllByText('Awaiting authorized verification and release').length).toBeGreaterThan(0);
  });
});
