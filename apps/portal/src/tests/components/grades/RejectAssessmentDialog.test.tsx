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

vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children, open }: any) => open ? <div data-testid="alert-dialog">{children}</div> : null,
  AlertDialogContent: ({ children, ...props }: any) => <div data-testid="alert-dialog-content" {...props}>{children}</div>,
  AlertDialogHeader: ({ children, ...props }: any) => <div data-testid="alert-dialog-header" {...props}>{children}</div>,
  AlertDialogTitle: ({ children, ...props }: any) => <div data-testid="alert-dialog-title" {...props}>{children}</div>,
  AlertDialogDescription: ({ children, ...props }: any) => <div data-testid="alert-dialog-description" {...props}>{children}</div>,
  AlertDialogFooter: ({ children, ...props }: any) => <div data-testid="alert-dialog-footer" {...props}>{children}</div>,
  AlertDialogAction: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="alert-dialog-action" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
  AlertDialogCancel: ({ children, ...props }: any) => (
    <button data-testid="alert-dialog-cancel" {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, ...props }: any) => (
    <textarea
      data-testid="reject-reason-textarea"
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      {...props}
    />
  ),
}));

import { RejectAssessmentDialog } from '@/components/grades/RejectAssessmentDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  open: true,
  assessmentId: 'assess-1',
  rejectReason: '',
  onRejectReasonChange: vi.fn(),
  onOpenChange: vi.fn(),
  onConfirm: vi.fn(),
};

describe('RejectAssessmentDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(<RejectAssessmentDialog {...defaultProps} open={false} />);
    expect(container.querySelector('[data-testid="alert-dialog"]')).toBeNull();
  });

  it('renders alert dialog when open', () => {
    wrap(<RejectAssessmentDialog {...defaultProps} />);
    expect(screen.getByTestId('alert-dialog')).toBeTruthy();
  });

  it('shows Reject Assessment title', () => {
    wrap(<RejectAssessmentDialog {...defaultProps} />);
    expect(screen.getByText('Reject Assessment')).toBeTruthy();
  });

  it('shows description about returning to teacher', () => {
    wrap(<RejectAssessmentDialog {...defaultProps} />);
    expect(screen.getByText(/returned to the teacher for revision/)).toBeTruthy();
  });

  it('renders rejection reason textarea', () => {
    wrap(<RejectAssessmentDialog {...defaultProps} />);
    expect(screen.getByTestId('reject-reason-textarea')).toBeTruthy();
  });

  it('textarea has correct placeholder', () => {
    wrap(<RejectAssessmentDialog {...defaultProps} />);
    const textarea = screen.getByTestId('reject-reason-textarea') as HTMLTextAreaElement;
    expect(textarea.placeholder).toBe('Enter rejection reason...');
  });

  it('textarea shows current rejectReason value', () => {
    wrap(<RejectAssessmentDialog {...defaultProps} rejectReason="Wrong marks" />);
    const textarea = screen.getByTestId('reject-reason-textarea') as HTMLTextAreaElement;
    expect(textarea.value).toBe('Wrong marks');
  });

  it('calls onRejectReasonChange when textarea changes', () => {
    const onRejectReasonChange = vi.fn();
    wrap(<RejectAssessmentDialog {...defaultProps} onRejectReasonChange={onRejectReasonChange} />);
    const textarea = screen.getByTestId('reject-reason-textarea');
    fireEvent.change(textarea, { target: { value: 'Some reason' } });
    expect(onRejectReasonChange).toHaveBeenCalledWith('Some reason');
  });

  it('renders Cancel button', () => {
    wrap(<RejectAssessmentDialog {...defaultProps} />);
    expect(screen.getByTestId('alert-dialog-cancel')).toBeTruthy();
  });

  it('Cancel button shows Cancel text', () => {
    wrap(<RejectAssessmentDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Reject action button', () => {
    wrap(<RejectAssessmentDialog {...defaultProps} />);
    expect(screen.getByTestId('alert-dialog-action')).toBeTruthy();
  });

  it('Reject button shows Reject text', () => {
    wrap(<RejectAssessmentDialog {...defaultProps} />);
    expect(screen.getByText('Reject')).toBeTruthy();
  });

  it('Reject button is disabled when rejectReason is empty', () => {
    wrap(<RejectAssessmentDialog {...defaultProps} rejectReason="" />);
    const btn = screen.getByTestId('alert-dialog-action');
    expect(btn).toBeTruthy();
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  it('Reject button is enabled when rejectReason has text', () => {
    wrap(<RejectAssessmentDialog {...defaultProps} rejectReason="Incorrect grading" />);
    const btn = screen.getByTestId('alert-dialog-action');
    expect((btn as HTMLButtonElement).disabled).toBe(false);
  });

  it('calls onConfirm when Reject button clicked with reason', () => {
    const onConfirm = vi.fn();
    wrap(<RejectAssessmentDialog {...defaultProps} rejectReason="Bad grades" onConfirm={onConfirm} />);
    fireEvent.click(screen.getByTestId('alert-dialog-action'));
    expect(onConfirm).toHaveBeenCalled();
  });

  it('renders dialog header', () => {
    wrap(<RejectAssessmentDialog {...defaultProps} />);
    expect(screen.getByTestId('alert-dialog-header')).toBeTruthy();
  });
});
