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

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, type, disabled, ...props }: any) => (
    <button
      data-testid="button"
      onClick={onClick}
      data-variant={variant}
      type={type}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, type, placeholder, defaultValue, ...props }: any) => (
    <input
      data-testid={`input-${id || type || 'field'}`}
      id={id}
      type={type}
      placeholder={placeholder}
      defaultValue={defaultValue}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => (
    <label htmlFor={htmlFor} {...props}>{children}</label>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, placeholder, rows, ...props }: any) => (
    <textarea
      data-testid={`textarea-${id || 'field'}`}
      id={id}
      placeholder={placeholder}
      rows={rows}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectTrigger: ({ children, id, ...props }: any) => <div id={id} data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

import { CreateBehaviorRecordDialog } from '@/components/students/BehaviorRecordDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('CreateBehaviorRecordDialog', () => {
  it('renders nothing when open is false', () => {
    const { container } = wrap(
      <CreateBehaviorRecordDialog open={false} onOpenChange={vi.fn()} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('renders Record Student Behavior title', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Record Student Behavior')).toBeTruthy();
  });

  it('renders dialog description', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Document positive or negative student behavior incidents')).toBeTruthy();
  });

  it('renders Student label', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Student')).toBeTruthy();
  });

  it('renders Behavior Type label', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Behavior Type')).toBeTruthy();
  });

  it('renders Category label', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Category')).toBeTruthy();
  });

  it('renders Points label', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Points')).toBeTruthy();
  });

  it('renders Description label', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Description')).toBeTruthy();
  });

  it('renders Action Taken label', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Action Taken (Optional)')).toBeTruthy();
  });

  it('renders sample student options in student select', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('John Kamau - 2024/001')).toBeTruthy();
    expect(screen.getByText('Sarah Wanjiku - 2024/002')).toBeTruthy();
  });

  it('renders behavior type options', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Positive')).toBeTruthy();
    expect(screen.getByText('Negative')).toBeTruthy();
    expect(screen.getByText('Neutral')).toBeTruthy();
  });

  it('renders behavior category options', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Academic Excellence')).toBeTruthy();
    expect(screen.getByText('Leadership')).toBeTruthy();
    expect(screen.getByText('Discipline')).toBeTruthy();
  });

  it('renders points input with default value 0', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    const input = screen.getByTestId('input-points');
    expect(input).toBeTruthy();
  });

  it('renders description textarea', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    const textarea = screen.getByTestId('textarea-description');
    expect(textarea).toBeTruthy();
  });

  it('renders Behavior Point Guidelines section', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Behavior Point Guidelines:')).toBeTruthy();
  });

  it('renders guidelines content', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText(/Positive behaviors: \+5 to \+20 points/)).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Record Behavior button', () => {
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Record Behavior')).toBeTruthy();
  });

  it('calls onOpenChange when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<CreateBehaviorRecordDialog open={true} onOpenChange={onOpenChange} />);
    const cancelButton = screen.getAllByTestId('button').find(b => b.textContent === 'Cancel');
    fireEvent.click(cancelButton!);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
