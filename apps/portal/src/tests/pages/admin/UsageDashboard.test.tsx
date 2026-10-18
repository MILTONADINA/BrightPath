import { describe, it, expect, vi } from 'vitest';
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

vi.mock('@/hooks/useUsageTracking', () => ({
  useUsageTracking: () => ({
    currentUsage: { seats_used: 10, staff_count: 2, sms_sent: 3, whatsapp_sent: 4, storage_gb: 5, api_calls: null },
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  })
}));
vi.mock('@/hooks/usePlanFeatures', () => ({
  usePlanFeatures: () => ({
    effectiveParameters: { max_students: 40, sms_messages: 30, whatsapp_messages: 20, storage_gb: 20, api_calls: 250000 },
    isLoading: false,
  })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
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

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

import UsageDashboard from '@/pages/admin/UsageDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('UsageDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<UsageDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders tenant plan limits and never coerces null API usage to zero (INV-TRUTH-002)', () => {
    wrap(<UsageDashboard />);
    expect(screen.getByText('10 of 40 seats')).toBeInTheDocument();
    expect(screen.getByText(/5\.0 of 20 GB/)).toBeInTheDocument();
    expect(screen.getAllByText(/Not tracked/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/of 250,000 daily limit/)).toBeInTheDocument();
    expect(screen.getAllByTestId('progress')).toHaveLength(4);
  });
});
