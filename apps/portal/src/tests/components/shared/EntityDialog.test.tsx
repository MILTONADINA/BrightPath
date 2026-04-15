import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';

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
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialog-description">{children}</div>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, variant, ...props }: any) => (
    <button
      type={type || 'button'}
      onClick={onClick}
      disabled={disabled}
      data-variant={variant}
      data-testid={`btn-${type || 'button'}`}
      {...props}
    >
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: any) => <div data-testid="form-wrapper">{children}</div>,
  FormField: ({ render: renderFn, control, name }: any) =>
    renderFn({ field: { value: '', onChange: vi.fn(), name } }),
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormControl: ({ children }: any) => <>{children}</>,
  FormMessage: () => null,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scroll-area" {...props}>{children}</div>,
}));

import { EntityDialog, ConfirmationDialog, ViewDialog } from '@/components/shared/EntityDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

// Helper wrapper that uses react-hook-form
function EntityDialogWrapper({ open = true, onSubmit = vi.fn(), ...rest }: any) {
  const form = useForm<{ name: string }>();
  return (
    <EntityDialog
      open={open}
      onOpenChange={vi.fn()}
      form={form}
      onSubmit={onSubmit}
      title="Edit Student"
      {...rest}
    >
      <input name="name" data-testid="name-input" />
    </EntityDialog>
  );
}

describe('EntityDialog', () => {
  it('does not render when open is false', () => {
    wrap(<EntityDialogWrapper open={false} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders when open is true', () => {
    wrap(<EntityDialogWrapper />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows the title', () => {
    wrap(<EntityDialogWrapper />);
    expect(screen.getByText('Edit Student')).toBeTruthy();
  });

  it('shows description when provided', () => {
    wrap(<EntityDialogWrapper description="Update student information" />);
    expect(screen.getByText('Update student information')).toBeTruthy();
  });

  it('does not show description when not provided', () => {
    wrap(<EntityDialogWrapper />);
    expect(screen.queryByTestId('dialog-description')).toBeNull();
  });

  it('renders children content', () => {
    wrap(<EntityDialogWrapper />);
    expect(screen.getByTestId('name-input')).toBeTruthy();
  });

  it('shows default Save submit label', () => {
    wrap(<EntityDialogWrapper />);
    expect(screen.getByText('Save')).toBeTruthy();
  });

  it('shows custom submit label', () => {
    wrap(<EntityDialogWrapper submitLabel="Update Student" />);
    expect(screen.getByText('Update Student')).toBeTruthy();
  });

  it('shows default Cancel label', () => {
    wrap(<EntityDialogWrapper />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows custom cancel label', () => {
    wrap(<EntityDialogWrapper cancelLabel="Discard" />);
    expect(screen.getByText('Discard')).toBeTruthy();
  });

  it('renders scroll area', () => {
    wrap(<EntityDialogWrapper />);
    expect(screen.getByTestId('scroll-area')).toBeTruthy();
  });

  it('renders dialog footer', () => {
    wrap(<EntityDialogWrapper />);
    expect(screen.getByTestId('dialog-footer')).toBeTruthy();
  });

  it('disables buttons when isSubmitting', () => {
    wrap(<EntityDialogWrapper isSubmitting={true} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.every((b: HTMLButtonElement) => b.disabled)).toBe(true);
  });
});

describe('ConfirmationDialog', () => {
  it('does not render when closed', () => {
    wrap(
      <ConfirmationDialog
        open={false}
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
        title="Confirm"
      />
    );
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders when open', () => {
    wrap(
      <ConfirmationDialog
        open={true}
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
        title="Confirm Delete"
      />
    );
    expect(screen.getByText('Confirm Delete')).toBeTruthy();
  });

  it('shows Confirm and Cancel buttons', () => {
    wrap(
      <ConfirmationDialog
        open={true}
        onOpenChange={vi.fn()}
        onConfirm={vi.fn()}
        title="Please Confirm"
      />
    );
    // Use getAllByText since both a title and button may say the same word
    expect(screen.getAllByText('Confirm').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('calls onConfirm when confirm clicked', () => {
    const onConfirm = vi.fn();
    wrap(
      <ConfirmationDialog
        open={true}
        onOpenChange={vi.fn()}
        onConfirm={onConfirm}
        title="Please Confirm"
        confirmLabel="Yes, Confirm"
      />
    );
    fireEvent.click(screen.getByText('Yes, Confirm'));
    expect(onConfirm).toHaveBeenCalled();
  });
});

describe('ViewDialog', () => {
  it('does not render when closed', () => {
    wrap(<ViewDialog open={false} onOpenChange={vi.fn()} title="View"><div>content</div></ViewDialog>);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders when open', () => {
    wrap(<ViewDialog open={true} onOpenChange={vi.fn()} title="Student Details"><div>content</div></ViewDialog>);
    expect(screen.getByText('Student Details')).toBeTruthy();
  });

  it('shows children content', () => {
    wrap(
      <ViewDialog open={true} onOpenChange={vi.fn()} title="Details">
        <div data-testid="view-content">Detail content</div>
      </ViewDialog>
    );
    expect(screen.getByTestId('view-content')).toBeTruthy();
  });

  it('shows footer when provided', () => {
    wrap(
      <ViewDialog open={true} onOpenChange={vi.fn()} title="Details" footer={<button>Close</button>}>
        <div>content</div>
      </ViewDialog>
    );
    expect(screen.getByText('Close')).toBeTruthy();
  });
});
