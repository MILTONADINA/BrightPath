import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const usageTrackingMock = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useUsageTracking', () => ({ useUsageTracking: () => usageTrackingMock() }));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="errorstate">{title}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

import UsageTrackingPage from '@/pages/analytics/UsageTrackingPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('UsageTrackingPage', () => {
  beforeEach(() => {
    usageTrackingMock.mockReset();
    usageTrackingMock.mockReturnValue({
      currentUsage: {
        seats_used: 11, staff_count: 22, sms_sent: 33, whatsapp_sent: 44,
        storage_gb: 5.5, api_calls: 70901,
        periodStart: '2026-08-01T00:00:00.000Z',
        periodEnd: '2026-08-31T23:59:59.999Z',
      },
      isLoading: false, error: null, refetch: vi.fn(),
    });
  });

  it('renders without crashing', () => {
    const { container } = wrap(<UsageTrackingPage />);
    expect(container).toBeTruthy();
  });

  it('renders the API-call not-tracked sentinel without inventing measured zeroes', () => {
    usageTrackingMock.mockReturnValue({
      currentUsage: {
        seats_used: 11, staff_count: 22, sms_sent: 33, whatsapp_sent: 44,
        storage_gb: 5.5, api_calls: null,
      },
      isLoading: false, error: null, refetch: vi.fn(),
    });

    wrap(<UsageTrackingPage />);

    expect(screen.getAllByText('Not tracked')).toHaveLength(2);
    expect(screen.queryByText('0')).toBeNull();
  });

  it('preserves an explicitly measured zero API-call count', () => {
    usageTrackingMock.mockReturnValue({
      currentUsage: {
        seats_used: 11, staff_count: 22, sms_sent: 33, whatsapp_sent: 44,
        storage_gb: 5.5, api_calls: 0,
      },
      isLoading: false, error: null, refetch: vi.fn(),
    });

    wrap(<UsageTrackingPage />);

    expect(screen.getAllByText('0')).toHaveLength(2);
    expect(screen.queryByText('Not tracked')).toBeNull();
  });

  it('preserves fully loaded nonzero usage values', () => {
    wrap(<UsageTrackingPage />);

    expect(screen.getAllByText('70901')).toHaveLength(2);
    expect(screen.getAllByText('11')).toHaveLength(2);
    expect(screen.getAllByText('5.50 GB')).toHaveLength(2);
    expect(screen.getByText('SMS Messages Month to date')).toBeTruthy();
    expect(screen.getByText('WhatsApp Messages Month to date')).toBeTruthy();
    expect(screen.queryByText(/Messages Today/)).toBeNull();
  });

  it('shows an error and no usage metrics when the query fails', () => {
    usageTrackingMock.mockReturnValue({
      currentUsage: undefined, isLoading: false,
      error: new Error('usage unavailable'), refetch: vi.fn(),
    });

    wrap(<UsageTrackingPage />);

    expect(screen.getByTestId('errorstate')).toBeTruthy();
    expect(screen.queryByText('API Calls')).toBeNull();
    expect(screen.queryByText('0')).toBeNull();
  });

  it('shows loading without rendering usage metrics', () => {
    usageTrackingMock.mockReturnValue({
      currentUsage: undefined, isLoading: true, error: null, refetch: vi.fn(),
    });

    wrap(<UsageTrackingPage />);

    expect(screen.getByRole('progressbar')).toBeTruthy();
    expect(screen.queryByText('API Calls')).toBeNull();
  });
});
