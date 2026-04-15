import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, type, maxLength, disabled, id, autoFocus, ...props }: any) => (
    <input
      id={id}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      type={type}
      maxLength={maxLength}
      disabled={disabled}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
}));

vi.mock('lucide-react', () => ({ default: () => <svg /> }));

import { ReAuthDialog } from '@/components/security/ReAuthDialog';

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  onSuccess: vi.fn(),
  actionDescription: 'Delete all student records',
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ReAuthDialog', () => {
  it('renders without crashing when open', () => {
    const { container } = wrap(<ReAuthDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('does not render when open is false', () => {
    wrap(<ReAuthDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders Re-authenticate to Continue title', () => {
    wrap(<ReAuthDialog {...defaultProps} />);
    expect(screen.getByText('Re-authenticate to Continue')).toBeTruthy();
  });

  it('renders action description', () => {
    wrap(<ReAuthDialog {...defaultProps} />);
    expect(screen.getByText(/Delete all student records/)).toBeTruthy();
  });

  it('renders Authentication Code label', () => {
    wrap(<ReAuthDialog {...defaultProps} />);
    expect(screen.getByText('Authentication Code (2FA)')).toBeTruthy();
  });

  it('renders input with placeholder', () => {
    wrap(<ReAuthDialog {...defaultProps} />);
    expect(screen.getByPlaceholderText('Enter 6-digit code')).toBeTruthy();
  });

  it('renders Verify & Continue button', () => {
    wrap(<ReAuthDialog {...defaultProps} />);
    expect(screen.getByText('Verify & Continue')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<ReAuthDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('calls onOpenChange(false) when Cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<ReAuthDialog {...defaultProps} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('Verify button is disabled when input is empty', () => {
    wrap(<ReAuthDialog {...defaultProps} />);
    const verifyBtn = screen.getByText('Verify & Continue').closest('button') as HTMLButtonElement;
    expect(verifyBtn.disabled).toBe(true);
  });

  it('enables Verify button when 6 digits entered', () => {
    wrap(<ReAuthDialog {...defaultProps} />);
    const input = screen.getByPlaceholderText('Enter 6-digit code');
    fireEvent.change(input, { target: { value: '123456' } });
    const verifyBtn = screen.getByText('Verify & Continue').closest('button') as HTMLButtonElement;
    expect(verifyBtn.disabled).toBe(false);
  });

  it('renders helper text about authenticator app', () => {
    wrap(<ReAuthDialog {...defaultProps} />);
    expect(screen.getByText(/Enter the 6-digit code from your authenticator app/)).toBeTruthy();
  });

  it('updates input value on change', () => {
    wrap(<ReAuthDialog {...defaultProps} />);
    const input = screen.getByPlaceholderText('Enter 6-digit code') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '123' } });
    expect(input.value).toBe('123');
  });
});
