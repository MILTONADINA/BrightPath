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

vi.mock('@/hooks/useVendorSubscriptions', () => ({
  useVendorSubscriptions: vi.fn(),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <h2 data-testid="dialog-title" {...props}>{children}</h2>,
  DialogDescription: ({ children, ...props }: any) => <p data-testid="dialog-desc" {...props}>{children}</p>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, ...props }: any) => (
    <button onClick={onClick} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, placeholder, ...props }: any) => (
    <input id={id} value={value ?? ''} onChange={onChange} type={type} placeholder={placeholder}
      data-testid={`input-${id}`} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ id, value, onChange, placeholder, rows, ...props }: any) => (
    <textarea id={id} value={value ?? ''} onChange={onChange} placeholder={placeholder} rows={rows}
      data-testid={`textarea-${id}`} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>{children}</select>
    </div>
  ),
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: () => null,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
}));

import { VendorPlanDialog } from '@/components/platform/VendorPlanDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultFormData = {
  name: '',
  description: '',
  tier: 'starter',
  billing_cycle: 'monthly',
  base_price: '',
  currency: 'KES',
  max_institutions: '',
  max_students: '',
  max_staff: '',
  max_storage_gb: '',
  base_countries: 'KE,UG,TZ,RW',
  pricing_tiers: '[]',
};

const defaultProps = {
  open: true,
  isEdit: false,
  formData: defaultFormData as any,
  onFormChange: vi.fn(),
  onSubmit: vi.fn(),
  onClose: vi.fn(),
};

describe('VendorPlanDialog', () => {
  it('renders nothing when closed', () => {
    wrap(<VendorPlanDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open', () => {
    wrap(<VendorPlanDialog {...defaultProps} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Create title when isEdit is false', () => {
    wrap(<VendorPlanDialog {...defaultProps} />);
    expect(screen.getByText('Create Subscription Plan')).toBeTruthy();
  });

  it('shows Edit title when isEdit is true', () => {
    wrap(<VendorPlanDialog {...defaultProps} isEdit={true} />);
    expect(screen.getByText('Edit Subscription Plan')).toBeTruthy();
  });

  it('shows create description when isEdit is false', () => {
    wrap(<VendorPlanDialog {...defaultProps} />);
    expect(screen.getByText(/Define a new subscription tier/)).toBeTruthy();
  });

  it('shows edit description when isEdit is true', () => {
    wrap(<VendorPlanDialog {...defaultProps} isEdit={true} />);
    expect(screen.getByText(/Update the subscription plan details/)).toBeTruthy();
  });

  it('renders plan name input', () => {
    wrap(<VendorPlanDialog {...defaultProps} />);
    expect(screen.getByTestId('input-name')).toBeTruthy();
  });

  it('renders base price input', () => {
    wrap(<VendorPlanDialog {...defaultProps} />);
    expect(screen.getByTestId('input-base_price')).toBeTruthy();
  });

  it('renders currency input', () => {
    wrap(<VendorPlanDialog {...defaultProps} />);
    expect(screen.getByTestId('input-currency')).toBeTruthy();
  });

  it('renders max institutions input', () => {
    wrap(<VendorPlanDialog {...defaultProps} />);
    expect(screen.getByTestId('input-max_institutions')).toBeTruthy();
  });

  it('renders max students input', () => {
    wrap(<VendorPlanDialog {...defaultProps} />);
    expect(screen.getByTestId('input-max_students')).toBeTruthy();
  });

  it('renders max staff input', () => {
    wrap(<VendorPlanDialog {...defaultProps} />);
    expect(screen.getByTestId('input-max_staff')).toBeTruthy();
  });

  it('renders max storage input', () => {
    wrap(<VendorPlanDialog {...defaultProps} />);
    expect(screen.getByTestId('input-max_storage_gb')).toBeTruthy();
  });

  it('renders base countries input', () => {
    wrap(<VendorPlanDialog {...defaultProps} />);
    expect(screen.getByTestId('input-base_countries')).toBeTruthy();
  });

  it('renders pricing tiers textarea', () => {
    wrap(<VendorPlanDialog {...defaultProps} />);
    expect(screen.getByTestId('textarea-pricing_tiers')).toBeTruthy();
  });

  it('shows Create Plan button when isEdit is false', () => {
    wrap(<VendorPlanDialog {...defaultProps} />);
    expect(screen.getByText('Create Plan')).toBeTruthy();
  });

  it('shows Update Plan button when isEdit is true', () => {
    wrap(<VendorPlanDialog {...defaultProps} isEdit={true} />);
    expect(screen.getByText('Update Plan')).toBeTruthy();
  });

  it('calls onSubmit when submit button clicked', () => {
    const onSubmit = vi.fn();
    wrap(<VendorPlanDialog {...defaultProps} onSubmit={onSubmit} />);
    screen.getByText('Create Plan').click();
    expect(onSubmit).toHaveBeenCalled();
  });

  it('calls onClose when Cancel clicked', () => {
    const onClose = vi.fn();
    wrap(<VendorPlanDialog {...defaultProps} onClose={onClose} />);
    screen.getByText('Cancel').click();
    expect(onClose).toHaveBeenCalled();
  });

  it('calls onFormChange when name input changes', () => {
    const onFormChange = vi.fn();
    wrap(<VendorPlanDialog {...defaultProps} onFormChange={onFormChange} />);
    fireEvent.change(screen.getByTestId('input-name'), { target: { value: 'Pro Plan' } });
    expect(onFormChange).toHaveBeenCalled();
  });

  it('renders description textarea', () => {
    wrap(<VendorPlanDialog {...defaultProps} />);
    expect(screen.getByTestId('textarea-description')).toBeTruthy();
  });
});
