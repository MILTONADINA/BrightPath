import { describe, it, expect, vi, beforeEach } from 'vitest';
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

const mockUseQuotaWarning = vi.fn();

vi.mock('@/hooks/useQuotaWarning', () => ({
  useQuotaWarning: (...args: any[]) => mockUseQuotaWarning(...args),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant, ...props }: any) => <div data-testid="alert" data-variant={variant} {...props}>{children}</div>,
  AlertTitle: ({ children, ...props }: any) => <div data-testid="alerttitle" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />,
}));

vi.mock('lucide-react', () => ({ default: () => <svg /> }));

import { QuotaWarningBanner } from '@/components/quota/QuotaWarningBanner';

const warningState80 = {
  currentUsage: 85,
  limit: 100,
  percentUsed: 85,
  isAtLimit: false,
  isAtWarning95: false,
  _isAtWarning80: true,
  shouldShowWarning: true,
  _warningLevel: 'warning80',
  remaining: 15,
  resetDate: undefined,
};

const warningStateLimit = {
  currentUsage: 100,
  limit: 100,
  percentUsed: 100,
  isAtLimit: true,
  isAtWarning95: true,
  _isAtWarning80: true,
  shouldShowWarning: true,
  _warningLevel: 'limit',
  remaining: 0,
  resetDate: undefined,
};

const warningStateHidden = {
  currentUsage: 50,
  limit: 100,
  percentUsed: 50,
  isAtLimit: false,
  isAtWarning95: false,
  _isAtWarning80: false,
  shouldShowWarning: false,
  _warningLevel: null,
  remaining: 50,
  resetDate: undefined,
};

const retryQuota = vi.fn();
const warningStateUnavailable = {
  currentUsage: null,
  limit: undefined,
  percentUsed: null,
  isAtLimit: false,
  isAtWarning95: false,
  _isAtWarning80: false,
  shouldShowWarning: true,
  _warningLevel: 'error',
  remaining: null,
  resetDate: undefined,
  availability: 'error',
  error: new Error('Quota service offline'),
  retry: retryQuota,
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('QuotaWarningBanner - 80% warning', () => {
  beforeEach(() => {
    mockUseQuotaWarning.mockReturnValue(warningState80);
  });

  it('renders without crashing', () => {
    const { container } = wrap(<QuotaWarningBanner featureKey="students" />);
    expect(container).toBeTruthy();
  });

  it('renders warning title', () => {
    wrap(<QuotaWarningBanner featureKey="students" />);
    expect(screen.getByText('Quota Usage Warning')).toBeTruthy();
  });

  it('renders usage percentage', () => {
    wrap(<QuotaWarningBanner featureKey="students" />);
    expect(screen.getAllByText(/85%/).length).toBeGreaterThanOrEqual(1);
  });

  it('renders Upgrade Plan button by default', () => {
    wrap(<QuotaWarningBanner featureKey="students" />);
    expect(screen.getByText('Upgrade Plan')).toBeTruthy();
  });

  it('renders Contact Sales button when not at limit', () => {
    wrap(<QuotaWarningBanner featureKey="students" />);
    expect(screen.getByText('Contact Sales')).toBeTruthy();
  });

  it('does not render upgrade button when showUpgradeButton is false', () => {
    wrap(<QuotaWarningBanner featureKey="students" showUpgradeButton={false} />);
    expect(screen.queryByText('Upgrade Plan')).toBeNull();
  });

  it('navigates to subscription on Upgrade Plan click', () => {
    wrap(<QuotaWarningBanner featureKey="students" />);
    fireEvent.click(screen.getByText('Upgrade Plan'));
    expect(mockNavigate).toHaveBeenCalledWith('/settings/subscription');
  });

  it('renders progress bar', () => {
    wrap(<QuotaWarningBanner featureKey="students" />);
    expect(screen.getByTestId('progress')).toBeTruthy();
  });

  it('calls onDismiss when dismiss button clicked', () => {
    const onDismiss = vi.fn();
    wrap(<QuotaWarningBanner featureKey="students" onDismiss={onDismiss} />);
    fireEvent.click(screen.getByLabelText('Dismiss'));
    expect(onDismiss).toHaveBeenCalled();
  });

  it('renders usage count in message', () => {
    wrap(<QuotaWarningBanner featureKey="students" />);
    expect(screen.getAllByText(/85.*\/.*100/).length).toBeGreaterThanOrEqual(1);
  });
});

describe('QuotaWarningBanner - at limit', () => {
  beforeEach(() => {
    mockUseQuotaWarning.mockReturnValue(warningStateLimit);
  });

  it('renders Quota Limit Reached title when at limit', () => {
    wrap(<QuotaWarningBanner featureKey="students" />);
    expect(screen.getByText('Quota Limit Reached')).toBeTruthy();
  });

  it('renders Upgrade Now button when at limit', () => {
    wrap(<QuotaWarningBanner featureKey="students" />);
    expect(screen.getByText('Upgrade Now')).toBeTruthy();
  });
});

describe('QuotaWarningBanner - hidden when no warning', () => {
  beforeEach(() => {
    mockUseQuotaWarning.mockReturnValue(warningStateHidden);
  });

  it('returns null when shouldShowWarning is false', () => {
    const { container } = wrap(<QuotaWarningBanner featureKey="students" />);
    expect(container.firstChild).toBeNull();
  });
});

describe('QuotaWarningBanner - unavailable', () => {
  beforeEach(() => {
    retryQuota.mockClear();
    mockUseQuotaWarning.mockReturnValue(warningStateUnavailable);
  });

  it('renders the failure and a working retry control instead of hiding it', () => {
    wrap(<QuotaWarningBanner featureKey="students" />);
    expect(screen.getByText('Quota usage unavailable')).toBeTruthy();
    expect(screen.getByText('Quota service offline')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry quota check' }));
    expect(retryQuota).toHaveBeenCalledTimes(1);
  });
});
