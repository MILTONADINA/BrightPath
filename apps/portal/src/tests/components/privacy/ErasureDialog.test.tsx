import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, ...props }: any) => (
    <textarea value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('lucide-react', () => ({ default: () => <svg /> }));

import { ErasureDialog } from '@/components/privacy/ErasureDialog';

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  erasureReason: '',
  onReasonChange: vi.fn(),
  onConfirm: vi.fn(),
  onCancel: vi.fn(),
  isProcessing: false,
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ErasureDialog', () => {
  it('renders without crashing when open', () => {
    const { container } = wrap(<ErasureDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('does not render when open is false', () => {
    wrap(<ErasureDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog title', () => {
    wrap(<ErasureDialog {...defaultProps} />);
    expect(screen.getByText('Request Data Deletion')).toBeTruthy();
  });

  it('DEC-ERASURE renders a reviewed-request description and promises no grace-period deletion', () => {
    wrap(<ErasureDialog {...defaultProps} />);
    expect(screen.getByText(/Nothing is deleted until they\s+approve it/)).toBeTruthy();
    expect(screen.getByText(/Attendance, grades and payment\s+records are kept/)).toBeTruthy();
    expect(screen.queryByText(/30-day grace period/)).toBeNull();
  });

  it('renders reason label', () => {
    wrap(<ErasureDialog {...defaultProps} />);
    expect(screen.getByText('Reason for deletion (optional)')).toBeTruthy();
  });

  it('renders textarea for reason', () => {
    wrap(<ErasureDialog {...defaultProps} />);
    expect(screen.getByPlaceholderText(/Please provide a reason/)).toBeTruthy();
  });

  it('calls onReasonChange when textarea changes', () => {
    const onReasonChange = vi.fn();
    wrap(<ErasureDialog {...defaultProps} onReasonChange={onReasonChange} />);
    fireEvent.change(screen.getByPlaceholderText(/Please provide a reason/), { target: { value: 'Test reason' } });
    expect(onReasonChange).toHaveBeenCalledWith('Test reason');
  });

  it('renders Cancel button', () => {
    wrap(<ErasureDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('renders Confirm Deletion Request button', () => {
    wrap(<ErasureDialog {...defaultProps} />);
    expect(screen.getByText('Confirm Deletion Request')).toBeTruthy();
  });

  it('calls onCancel when Cancel clicked', () => {
    const onCancel = vi.fn();
    wrap(<ErasureDialog {...defaultProps} onCancel={onCancel} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onCancel).toHaveBeenCalled();
  });

  it('calls onConfirm when confirm button clicked', () => {
    const onConfirm = vi.fn();
    wrap(<ErasureDialog {...defaultProps} onConfirm={onConfirm} />);
    fireEvent.click(screen.getByText('Confirm Deletion Request'));
    expect(onConfirm).toHaveBeenCalled();
  });

  it('shows Processing text when isProcessing is true', () => {
    wrap(<ErasureDialog {...defaultProps} isProcessing={true} />);
    expect(screen.getByText('Processing...')).toBeTruthy();
  });

  it('disables buttons when isProcessing is true', () => {
    wrap(<ErasureDialog {...defaultProps} isProcessing={true} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.some(b => (b as HTMLButtonElement).disabled)).toBe(true);
  });

  it('renders destructive alert about data loss', () => {
    wrap(<ErasureDialog {...defaultProps} />);
    expect(screen.getByText(/You will lose access/)).toBeTruthy();
  });
});
