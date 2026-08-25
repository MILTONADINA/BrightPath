import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: any) => <div data-testid="dropdown-menu">{children}</div>,
  DropdownMenuContent: ({ children }: any) => <div data-testid="dropdown-content">{children}</div>,
  DropdownMenuItem: ({ children, onClick, ...props }: any) => (
    <div role="menuitem" onClick={onClick} {...props}>{children}</div>
  ),
  DropdownMenuSeparator: () => <hr />,
  DropdownMenuTrigger: ({ children, asChild }: any) => (
    <div data-testid="dropdown-trigger">{children}</div>
  ),
}));

vi.mock('@mui/icons-material/Cancel', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/CheckCircle', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Delete', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Description', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Edit', () => ({ default: () => <svg /> }));
vi.mock('@mui/icons-material/Visibility', () => ({ default: () => <svg /> }));

import { AssessmentActionMenu } from '@/components/grades/AssessmentActionMenu';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const baseAssessment = {
  id: 'assess-1',
  name: 'Midterm Exam',
  status: 'draft',
  class_id: 'cls-1',
  term_id: 'term-1',
  assessment_type: 'exam',
  total_marks: 100,
  passing_marks: 40,
  date: '2026-03-01',
  course_id: null,
  created_at: '2026-01-01',
  tenant_id: 't-1',
};

const baseProps = {
  assessment: baseAssessment as any,
  canManageAssessments: false,
  canVerifyAsHOD: false,
  canVerifyAsExam: false,
  canRelease: false,
  onViewDetails: vi.fn(),
  onManageWorkflow: vi.fn(),
  onEdit: vi.fn(),
  onPublish: vi.fn(),
  onVerifyHOD: vi.fn(),
  onVerifyExam: vi.fn(),
  onRelease: vi.fn(),
  onReject: vi.fn(),
  onDelete: vi.fn(),
};

describe('AssessmentActionMenu', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AssessmentActionMenu {...baseProps} />);
    expect(container).toBeTruthy();
  });

  it('renders dropdown trigger with Actions button', () => {
    wrap(<AssessmentActionMenu {...baseProps} />);
    expect(screen.getByRole('button', { name: /actions/i })).toBeTruthy();
  });

  it('renders the grade-entry action', () => {
    wrap(<AssessmentActionMenu {...baseProps} />);
    expect(screen.getByText('Enter Grades')).toBeTruthy();
  });

  it('renders Manage Workflow menu item', () => {
    wrap(<AssessmentActionMenu {...baseProps} />);
    expect(screen.getByText('Manage Workflow')).toBeTruthy();
  });

  it('calls onViewDetails with assessment id from the grade-entry action', () => {
    const onViewDetails = vi.fn();
    wrap(<AssessmentActionMenu {...baseProps} onViewDetails={onViewDetails} />);
    fireEvent.click(screen.getByText('Enter Grades'));
    expect(onViewDetails).toHaveBeenCalledWith('assess-1');
  });

  it('disables grade entry with an explicit reason when its route IDs are absent', () => {
    wrap(<AssessmentActionMenu {...baseProps} gradeEntryDisabledReason="Class is unavailable" />);
    const item = screen.getByText('Grade entry unavailable').closest('[role="menuitem"]');
    expect(item).toHaveAttribute('title', 'Class is unavailable');
    expect(item).toHaveAttribute('disabled');
  });

  it('calls onManageWorkflow with assessment id', () => {
    const onManageWorkflow = vi.fn();
    wrap(<AssessmentActionMenu {...baseProps} onManageWorkflow={onManageWorkflow} />);
    fireEvent.click(screen.getByText('Manage Workflow'));
    expect(onManageWorkflow).toHaveBeenCalledWith('assess-1');
  });

  it('shows Edit, Publish and Delete when canManageAssessments is true', () => {
    wrap(<AssessmentActionMenu {...baseProps} canManageAssessments={true} />);
    expect(screen.getByText('Edit')).toBeTruthy();
    expect(screen.getByText('Publish')).toBeTruthy();
    expect(screen.getByText('Delete')).toBeTruthy();
  });

  it('hides Edit when canManageAssessments is false', () => {
    wrap(<AssessmentActionMenu {...baseProps} canManageAssessments={false} />);
    expect(screen.queryByText('Edit')).toBeNull();
  });

  it('calls onEdit with assessment when Edit clicked', () => {
    const onEdit = vi.fn();
    wrap(<AssessmentActionMenu {...baseProps} canManageAssessments={true} onEdit={onEdit} />);
    fireEvent.click(screen.getByText('Edit'));
    expect(onEdit).toHaveBeenCalledWith(baseAssessment);
  });

  it('calls onDelete with assessment id when Delete clicked', () => {
    const onDelete = vi.fn();
    wrap(<AssessmentActionMenu {...baseProps} canManageAssessments={true} onDelete={onDelete} />);
    fireEvent.click(screen.getByText('Delete'));
    expect(onDelete).toHaveBeenCalledWith('assess-1');
  });

  it('shows Verify (HOD) when canVerifyAsHOD and status is submitted', () => {
    const submitted = { ...baseAssessment, status: 'submitted' };
    wrap(<AssessmentActionMenu {...baseProps} assessment={submitted as any} canVerifyAsHOD={true} />);
    expect(screen.getByText('Verify (HOD)')).toBeTruthy();
  });

  it('shows Verify (Exam) when canVerifyAsExam and status is verified', () => {
    const verified = { ...baseAssessment, status: 'verified' };
    wrap(<AssessmentActionMenu {...baseProps} assessment={verified as any} canVerifyAsExam={true} />);
    expect(screen.getByText('Verify (Exam)')).toBeTruthy();
  });

  it('shows Release Grades when canRelease and status is verified', () => {
    const verified = { ...baseAssessment, status: 'verified' };
    wrap(<AssessmentActionMenu {...baseProps} assessment={verified as any} canRelease={true} />);
    expect(screen.getByText('Release Grades')).toBeTruthy();
  });

  it('does not show HOD verification items when status is not submitted', () => {
    wrap(<AssessmentActionMenu {...baseProps} canVerifyAsHOD={true} />);
    expect(screen.queryByText('Verify (HOD)')).toBeNull();
  });
});
