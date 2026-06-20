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

const createMutate = vi.fn().mockResolvedValue({});
const updateMutate = vi.fn().mockResolvedValue({});

vi.mock('@/hooks/useGuardians', () => ({
  useCreateGuardian: () => ({ mutateAsync: createMutate, isPending: false }),
  useUpdateGuardian: () => ({ mutateAsync: updateMutate, isPending: false }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} type={type} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: React.forwardRef(({ id, placeholder, type, ...props }: any, ref: any) => (
    <input
      ref={ref}
      data-testid={`input-${id || type || 'field'}`}
      id={id}
      placeholder={placeholder}
      type={type || 'text'}
      {...props}
    />
  )),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => <div data-testid="select">{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span data-testid="select-value">{placeholder || ''}</span>,
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-testid={`select-item-${value}`}>{children}</div>,
}));

import { AddGuardianDialog } from '@/components/guardians/AddGuardianDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('AddGuardianDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(<AddGuardianDialog open={false} onOpenChange={vi.fn()} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Add New Guardian title when no guardian prop', () => {
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Add New Guardian')).toBeTruthy();
  });

  it('shows Edit Guardian title when guardian prop provided', () => {
    const guardian = {
      id: 'g1', first_name: 'Jane', last_name: 'Doe', phone_primary: '0712345678',
      preferred_language: 'en', preferred_contact_method: 'sms' as const,
      sms_opt_in: true, email_opt_in: true,
    };
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} guardian={guardian as any} />);
    expect(screen.getByText('Edit Guardian')).toBeTruthy();
  });

  it('renders First Name label', () => {
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('First Name *')).toBeTruthy();
  });

  it('renders Last Name label', () => {
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Last Name *')).toBeTruthy();
  });

  it('renders Primary Phone label', () => {
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Primary Phone *')).toBeTruthy();
  });

  it('renders first name input', () => {
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-first_name')).toBeTruthy();
  });

  it('renders last name input', () => {
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-last_name')).toBeTruthy();
  });

  it('renders primary phone input', () => {
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-phone_primary')).toBeTruthy();
  });

  it('renders email input', () => {
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('input-email')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Create Guardian button for new guardian', () => {
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Create Guardian')).toBeTruthy();
  });

  it('renders Update Guardian button for existing guardian', () => {
    const guardian = {
      id: 'g1', first_name: 'Jane', last_name: 'Doe', phone_primary: '0712345678',
      preferred_language: 'en', preferred_contact_method: 'sms' as const,
      sms_opt_in: true, email_opt_in: true,
    };
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} guardian={guardian as any} />);
    expect(screen.getByText('Update Guardian')).toBeTruthy();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<AddGuardianDialog open={true} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders Title select', () => {
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Title')).toBeTruthy();
  });

  it('renders Preferred Contact Method label', () => {
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Preferred Contact Method')).toBeTruthy();
  });

  it('omits email (sends undefined, not empty string) when left blank on create', async () => {
    createMutate.mockClear();
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByTestId('input-first_name'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByTestId('input-last_name'), { target: { value: 'Doe' } });
    fireEvent.change(screen.getByTestId('input-phone_primary'), { target: { value: '0712345678' } });
    fireEvent.click(screen.getByText('Create Guardian'));
    await vi.waitFor(() => expect(createMutate).toHaveBeenCalled());
    const payload = createMutate.mock.calls[0][0];
    // Must NOT be '' — backend @IsEmail() rejects '' even with @IsOptional()
    expect(payload.email).toBeUndefined();
  });

  it('keeps a valid email when provided on create', async () => {
    createMutate.mockClear();
    wrap(<AddGuardianDialog open={true} onOpenChange={vi.fn()} />);
    fireEvent.change(screen.getByTestId('input-first_name'), { target: { value: 'Jane' } });
    fireEvent.change(screen.getByTestId('input-last_name'), { target: { value: 'Doe' } });
    fireEvent.change(screen.getByTestId('input-phone_primary'), { target: { value: '0712345678' } });
    fireEvent.change(screen.getByTestId('input-email'), { target: { value: 'jane@example.com' } });
    fireEvent.click(screen.getByText('Create Guardian'));
    await vi.waitFor(() => expect(createMutate).toHaveBeenCalled());
    expect(createMutate.mock.calls[0][0].email).toBe('jane@example.com');
  });
});
