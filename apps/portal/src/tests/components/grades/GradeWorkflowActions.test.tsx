import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const roleState = vi.hoisted(() => ({
  roles: [{ role: 'admin' }, { role: 'exam_officer' }, { role: 'teacher' }],
  isHod: true,
}));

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

// INV-AUTHZ-001: the component no longer asks `canVerifyGrades()` /
// `canReleaseGrades()` (rank comparisons); it reads the caller's ROLE ROWS and
// matches them against each route's own @Roles(...). The mock therefore has to
// grant real roles rather than blanket-true predicates.
vi.mock('@/hooks/useRoleHierarchy', () => ({
  useRoleHierarchy: () => ({
    isHODOfDepartment: () => roleState.isHod,
    hasRole: () => true,
    userRoles: roleState.roles,
    canVerifyGrades: () => true,
    canReleaseGrades: () => true,
  }),
}));

vi.mock('@/lib/api/grades', () => ({
  updateAssessmentWorkflow: vi.fn().mockResolvedValue({}),
  verifyAssessmentAsHOD: vi.fn().mockResolvedValue(undefined),
  verifyAssessmentAsExamOfficer: vi.fn().mockResolvedValue(undefined),
  releaseGrades: vi.fn().mockResolvedValue(undefined),
  rejectAssessmentWithNotification: vi.fn().mockResolvedValue({}),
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
  Dialog: ({ children, open }: any) => open ? <div data-testid="workflow-confirm-dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="workflow-dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, rows, ...props }: any) => (
    <textarea value={value} onChange={onChange} placeholder={placeholder} rows={rows} {...props} />
  ),
}));

vi.mock('./GradeRejectionDialog', () => ({
  GradeRejectionDialog: ({ open, onClose }: any) =>
    open ? <div data-testid="rejection-dialog"><button onClick={onClose}>Close Rejection</button></div> : null,
}));

vi.mock('@/components/grades/GradeRejectionDialog', () => ({
  GradeRejectionDialog: ({ open, onClose }: any) =>
    open ? <div data-testid="rejection-dialog"><button onClick={onClose}>Close Rejection</button></div> : null,
}));

import { GradeWorkflowActions } from '@/components/grades/GradeWorkflowActions';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('GradeWorkflowActions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    roleState.roles = [{ role: 'admin' }, { role: 'exam_officer' }, { role: 'teacher' }];
    roleState.isHod = true;
  });
  it('renders status badge for draft', () => {
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="draft" courseId="c1" />);
    expect(screen.getByTestId('badge')).toBeTruthy();
  });

  it('shows Draft label in badge', () => {
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="draft" courseId="c1" />);
    expect(screen.getByText('Draft')).toBeTruthy();
  });

  it('shows draft description text', () => {
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="draft" courseId="c1" />);
    expect(screen.getByText('Grades being entered')).toBeTruthy();
  });

  it('shows Submit for Review action button when draft', () => {
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="draft" courseId="c1" />);
    expect(screen.getByText('Submit for Review')).toBeTruthy();
  });

  it('shows HOD Verify action when submitted and departmentId provided', () => {
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="submitted" courseId="c1" departmentId="dept-1" />);
    expect(screen.getByText('HOD Verify')).toBeTruthy();
  });

  it('shows Reject action when submitted and departmentId provided', () => {
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="submitted" courseId="c1" departmentId="dept-1" />);
    expect(screen.getByText('Reject')).toBeTruthy();
  });

  it('shows Release Grades for an authorized releaser in the verified state', () => {
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="verified" courseId="c1" />);
    expect(screen.getByText('Release Grades')).toBeTruthy();
  });

  it('truthfully labels the exam-officer operation that verifies and releases', () => {
    roleState.roles = [{ role: 'exam_officer' }];
    roleState.isHod = false;
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="verified" courseId="c1" />);
    expect(screen.getByText('Verify and Release Grades')).toBeTruthy();
  });

  it('shows released status label', () => {
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="released" courseId="c1" />);
    expect(screen.getByText('Released')).toBeTruthy();
  });

  it('shows no action buttons for released status', () => {
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="released" courseId="c1" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('opens confirm dialog when Submit for Review clicked', () => {
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="draft" courseId="c1" />);
    fireEvent.click(screen.getByText('Submit for Review'));
    expect(screen.getByTestId('workflow-confirm-dialog')).toBeTruthy();
  });

  it('submits into the actual HOD source state', async () => {
    const api = await import('@/lib/api/grades');
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="draft" courseId="c1" />);
    fireEvent.click(screen.getByText('Submit for Review'));
    fireEvent.click(screen.getByText('Confirm'));
    await waitFor(() =>
      expect(api.updateAssessmentWorkflow).toHaveBeenCalledWith('a1', {
        status: 'submitted',
      }),
    );
  });

  it('R80: Release Grades dispatches the dedicated release endpoint', async () => {
    const api = await import('@/lib/api/grades');
    wrap(
      <GradeWorkflowActions
        assessmentId="a1"
        currentStatus="verified"
        courseId="c1"
      />,
    );
    fireEvent.click(screen.getByText('Release Grades'));
    fireEvent.click(screen.getByText('Confirm'));
    await waitFor(() =>
      expect(api.releaseGrades).toHaveBeenCalledWith('a1'),
    );
  });

  it('dispatches HOD verification from submitted', async () => {
    const api = await import('@/lib/api/grades');
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="submitted" courseId="c1" departmentId="dept-1" />);
    fireEvent.click(screen.getByText('HOD Verify'));
    fireEvent.click(screen.getByText('Confirm'));
    await waitFor(() => expect(api.verifyAssessmentAsHOD).toHaveBeenCalledWith('a1', true, ''));
  });

  it('dispatches the exam-officer verify-and-release endpoint', async () => {
    const api = await import('@/lib/api/grades');
    roleState.roles = [{ role: 'exam_officer' }];
    roleState.isHod = false;
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="verified" courseId="c1" />);
    fireEvent.click(screen.getByText('Verify and Release Grades'));
    fireEvent.click(screen.getByText('Confirm'));
    await waitFor(() => expect(api.verifyAssessmentAsExamOfficer).toHaveBeenCalledWith('a1', true, ''));
  });

  it('opens rejection dialog when Reject clicked', () => {
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="submitted" courseId="c1" departmentId="dept-1" />);
    fireEvent.click(screen.getByText('Reject'));
    expect(screen.getByTestId('rejection-dialog')).toBeTruthy();
  });

  it('shows submitted label in badge', () => {
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="submitted" courseId="c1" />);
    expect(screen.getByText('Submitted')).toBeTruthy();
  });

  it('shows Submitted description text', () => {
    wrap(<GradeWorkflowActions assessmentId="a1" currentStatus="submitted" courseId="c1" />);
    expect(screen.getByText('Awaiting HOD verification')).toBeTruthy();
  });
});
