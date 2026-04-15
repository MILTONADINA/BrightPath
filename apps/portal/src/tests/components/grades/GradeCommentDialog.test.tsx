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

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, size, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, value, onChange, placeholder, rows, ...props }: any) => (
    <textarea id={id} data-testid={`textarea-${id || 'field'}`} value={value} onChange={onChange} placeholder={placeholder} rows={rows} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => <div data-testid="select">{children}</div>,
  SelectTrigger: ({ children, id, ...props }: any) => <div id={id} {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

import { GradeCommentDialog } from '@/components/grades/GradeCommentDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('GradeCommentDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(
      <GradeCommentDialog open={false} onOpenChange={vi.fn()} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(<GradeCommentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Add Teacher Comment title', () => {
    wrap(<GradeCommentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Add Teacher Comment')).toBeTruthy();
  });

  it('shows student and course in description', () => {
    wrap(<GradeCommentDialog open={true} onOpenChange={vi.fn()} studentName="Alice" courseName="Math" />);
    expect(screen.getByText(/Alice/)).toBeTruthy();
    expect(screen.getByText(/Math/)).toBeTruthy();
  });

  it('shows Performance Level label', () => {
    wrap(<GradeCommentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Performance Level')).toBeTruthy();
  });

  it('shows Quick Comments label', () => {
    wrap(<GradeCommentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Quick Comments')).toBeTruthy();
  });

  it('shows Teacher Comment label', () => {
    wrap(<GradeCommentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Teacher Comment')).toBeTruthy();
  });

  it('renders comment textarea', () => {
    wrap(<GradeCommentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('textarea-comment')).toBeTruthy();
  });

  it('renders Save Comment button', () => {
    wrap(<GradeCommentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Save Comment')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<GradeCommentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<GradeCommentDialog open={true} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows quick comment buttons', () => {
    wrap(<GradeCommentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Excellent work! Keep it up.')).toBeTruthy();
  });

  it('populates textarea when quick comment clicked', () => {
    wrap(<GradeCommentDialog open={true} onOpenChange={vi.fn()} />);
    fireEvent.click(screen.getByText('Excellent work! Keep it up.'));
    const textarea = screen.getByTestId('textarea-comment') as HTMLTextAreaElement;
    expect(textarea.value).toBe('Excellent work! Keep it up.');
  });

  it('shows character count', () => {
    wrap(<GradeCommentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/\/500 characters/)).toBeTruthy();
  });

  it('renders performance select', () => {
    wrap(<GradeCommentDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });
});
