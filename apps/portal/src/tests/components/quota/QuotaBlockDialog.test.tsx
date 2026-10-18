import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />,
}));

vi.mock('date-fns', () => ({
  format: vi.fn().mockReturnValue('January 1, 2025'),
}));

vi.mock('lucide-react', () => ({ default: () => <svg /> }));

import { QuotaBlockDialog } from '@/components/quota/QuotaBlockDialog';

const defaultProps = {
  open: true,
  onClose: vi.fn(),
  featureName: 'Students',
  currentUsage: 100,
  limit: 100,
  unit: '',
  resetDate: undefined,
  alternativeAction: undefined,
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('QuotaBlockDialog', () => {
  it('renders without crashing when open', () => {
    const { container } = wrap(<QuotaBlockDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('does not render when open is false', () => {
    wrap(<QuotaBlockDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('renders Quota Limit Reached title', () => {
    wrap(<QuotaBlockDialog {...defaultProps} />);
    expect(screen.getByText('Quota Limit Reached')).toBeTruthy();
  });

  it('renders feature name in description', () => {
    wrap(<QuotaBlockDialog {...defaultProps} />);
    expect(screen.getAllByText(/Students/).length).toBeGreaterThanOrEqual(1);
  });

  it('renders usage display 100%', () => {
    wrap(<QuotaBlockDialog {...defaultProps} />);
    expect(screen.getByText(/100.*\/ 100.*\(100%\)/)).toBeTruthy();
  });

  it('renders progress bar at 100', () => {
    wrap(<QuotaBlockDialog {...defaultProps} />);
    const progress = screen.getByTestId('progress');
    expect(progress).toBeTruthy();
  });

  it('renders Cancel button', () => {
    wrap(<QuotaBlockDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('calls onClose when Cancel clicked', () => {
    const onClose = vi.fn();
    wrap(<QuotaBlockDialog {...defaultProps} onClose={onClose} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onClose).toHaveBeenCalled();
  });

  it('renders Upgrade Plan button', () => {
    wrap(<QuotaBlockDialog {...defaultProps} />);
    expect(screen.getByText('Upgrade Plan')).toBeTruthy();
  });

  it('renders Contact Sales button', () => {
    wrap(<QuotaBlockDialog {...defaultProps} />);
    expect(screen.getByText('Contact Sales')).toBeTruthy();
  });

  it('navigates to billing on Upgrade Plan click', () => {
    wrap(<QuotaBlockDialog {...defaultProps} />);
    fireEvent.click(screen.getByText('Upgrade Plan'));
    expect(mockNavigate).toHaveBeenCalledWith('/settings/billing?upgrade=true');
  });

  it('shows reset date when provided', () => {
    wrap(<QuotaBlockDialog {...defaultProps} resetDate="2025-02-01" />);
    expect(screen.getByText(/January 1, 2025/)).toBeTruthy();
  });

  it('renders alternative action button when provided', () => {
    const alternativeAction = { label: 'Archive Old', action: vi.fn() };
    wrap(<QuotaBlockDialog {...defaultProps} alternativeAction={alternativeAction} />);
    expect(screen.getAllByText('Archive Old').length).toBeGreaterThanOrEqual(1);
  });
});
