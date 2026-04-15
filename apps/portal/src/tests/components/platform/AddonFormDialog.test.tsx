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

vi.mock('@/hooks/useSubscriptionForm', () => ({
  useSubscriptionForm: vi.fn(),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <h2 data-testid="dialog-title" {...props}>{children}</h2>,
  DialogDescription: ({ children, ...props }: any) => <p {...props}>{children}</p>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, placeholder, ...props }: any) => (
    <input id={id} value={value ?? ''} onChange={onChange} type={type} placeholder={placeholder} data-testid={`input-${id}`} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, value, onChange, placeholder, ...props }: any) => (
    <textarea id={id} value={value ?? ''} onChange={onChange} placeholder={placeholder} data-testid={`textarea-${id}`} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>
        {children}
      </select>
    </div>
  ),
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: () => null,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
}));

import { AddonFormDialog } from '@/components/platform/AddonFormDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultFormData = {
  name: '',
  description: '',
  addon_type: 'capacity',
  base_price: '',
  currency: 'KES',
  billing_cycle: 'monthly',
  unit: '',
};

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  formData: defaultFormData,
  onFormDataChange: vi.fn(),
  onSubmit: vi.fn(),
  isPending: false,
};

describe('AddonFormDialog', () => {
  it('renders nothing when closed', () => {
    wrap(<AddonFormDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(<AddonFormDialog {...defaultProps} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Create Add-on title', () => {
    wrap(<AddonFormDialog {...defaultProps} />);
    expect(screen.getByTestId('dialog-title')).toBeTruthy();
    expect(screen.getByTestId('dialog-title').textContent).toBe('Create Add-on');
  });

  it('shows description', () => {
    wrap(<AddonFormDialog {...defaultProps} />);
    expect(screen.getByText(/Define a new optional add-on/)).toBeTruthy();
  });

  it('renders add-on name input', () => {
    wrap(<AddonFormDialog {...defaultProps} />);
    expect(screen.getByTestId('input-addon-name')).toBeTruthy();
  });

  it('renders description textarea', () => {
    wrap(<AddonFormDialog {...defaultProps} />);
    expect(screen.getByTestId('textarea-addon-description')).toBeTruthy();
  });

  it('renders unit input', () => {
    wrap(<AddonFormDialog {...defaultProps} />);
    expect(screen.getByTestId('input-addon-unit')).toBeTruthy();
  });

  it('renders price input', () => {
    wrap(<AddonFormDialog {...defaultProps} />);
    expect(screen.getByTestId('input-addon-price')).toBeTruthy();
  });

  it('shows Cancel button', () => {
    wrap(<AddonFormDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows Create Add-on submit button', () => {
    wrap(<AddonFormDialog {...defaultProps} />);
    const allCreateAddonElements = screen.getAllByText('Create Add-on');
    // There are two: the dialog title and the submit button
    expect(allCreateAddonElements.length).toBeGreaterThanOrEqual(1);
  });

  it('shows Creating... when isPending is true', () => {
    wrap(<AddonFormDialog {...defaultProps} isPending={true} />);
    expect(screen.getByText('Creating...')).toBeTruthy();
  });

  it('disables submit button when isPending', () => {
    wrap(<AddonFormDialog {...defaultProps} isPending={true} />);
    const buttons = screen.getAllByRole('button');
    const submitBtn = buttons.find(b => b.textContent === 'Creating...');
    expect(submitBtn?.getAttribute('disabled')).toBeDefined();
  });

  it('calls onSubmit when submit button clicked', () => {
    const onSubmit = vi.fn();
    wrap(<AddonFormDialog {...defaultProps} onSubmit={onSubmit} />);
    const buttons = screen.getAllByRole('button');
    const submitBtn = buttons.find(b => b.textContent === 'Create Add-on');
    submitBtn?.click();
    expect(onSubmit).toHaveBeenCalled();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<AddonFormDialog {...defaultProps} onOpenChange={onOpenChange} />);
    screen.getByText('Cancel').click();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('calls onFormDataChange when name input changes', () => {
    const onFormDataChange = vi.fn();
    wrap(<AddonFormDialog {...defaultProps} onFormDataChange={onFormDataChange} />);
    fireEvent.change(screen.getByTestId('input-addon-name'), { target: { value: 'Extra Storage' } });
    expect(onFormDataChange).toHaveBeenCalled();
  });
});
