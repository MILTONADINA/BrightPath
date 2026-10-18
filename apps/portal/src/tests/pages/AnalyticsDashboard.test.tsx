import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, availability: 'ready' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/calendar', () => ({
  Calendar: ({ children, ...props }: any) => <div data-testid="calendar" {...props}>{children}</div>
}));

vi.mock('@/components/ui/popover', () => ({
  Popover: ({ children, ...props }: any) => <div data-testid="popover" {...props}>{children}</div>,
  PopoverContent: ({ children, ...props }: any) => <div data-testid="popovercontent" {...props}>{children}</div>,
  PopoverTrigger: ({ children, ...props }: any) => <div data-testid="popovertrigger" {...props}>{children}</div>
}));

vi.mock('@/components/analytics/OnboardingFunnel', () => ({
  OnboardingFunnel: ({ children, ...props }: any) => <div data-testid="onboardingfunnel" {...props}>{children}</div>
}));

vi.mock('@/components/analytics/EngagementDashboard', () => ({
  EngagementDashboard: ({ children, ...props }: any) => <div data-testid="engagementdashboard" {...props}>{children}</div>
}));

vi.mock('@/components/analytics/PaymentInsights', () => ({
  PaymentInsights: ({ children, ...props }: any) => <div data-testid="paymentinsights" {...props}>{children}</div>
}));

import AnalyticsDashboard from '@/pages/AnalyticsDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AnalyticsDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AnalyticsDashboard />);
    expect(container).toBeTruthy();
  });
});
