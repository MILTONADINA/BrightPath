import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, availability: 'ready' }) }));

const exp = vi.hoisted(() => ({
  toast: vi.fn(),
  exportAllReports: vi.fn(),
  exportFunnelReport: vi.fn(),
  exportEngagementReport: vi.fn(),
  exportPaymentReport: vi.fn(),
}));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: exp.toast }) }));
vi.mock('@/lib/analytics/exportReports', () => ({
  exportAllReports: exp.exportAllReports,
  exportFunnelReport: exp.exportFunnelReport,
  exportEngagementReport: exp.exportEngagementReport,
  exportPaymentReport: exp.exportPaymentReport,
}));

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
  beforeEach(() => {
    Object.values(exp).forEach((fn) => fn.mockReset());
  });

  it('shows the dashboard heading and gives every section the default 30-day window', () => {
    const { getByRole, getByTestId } = wrap(<AnalyticsDashboard />);
    expect(getByRole('heading', { level: 1, name: 'Analytics Dashboard' })).toBeInTheDocument();
    expect(getByTestId('engagementdashboard')).toHaveAttribute('days', '30');
    expect(getByTestId('paymentinsights')).toHaveAttribute('timezone', 'Africa/Nairobi');
    expect(getByTestId('onboardingfunnel')).toBeInTheDocument();
  });

  it('exports all reports for the tenant, window and tenant time zone, then confirms', async () => {
    exp.exportAllReports.mockResolvedValue(undefined);
    const { getByText } = wrap(<AnalyticsDashboard />);
    fireEvent.click(getByText('Export'));

    await waitFor(() => expect(exp.toast).toHaveBeenCalledWith({ title: 'Export complete', description: 'Your report has been downloaded.' }));
    const [tenantId, from, to, days, timezone] = exp.exportAllReports.mock.calls[0];
    expect(tenantId).toBe('t1');
    expect(days).toBe(30);
    expect(timezone).toBe('Africa/Nairobi');
    expect(Math.round((to.getTime() - from.getTime()) / 86_400_000)).toBe(30);
  });

  it('reports a failed funnel export with its error message', async () => {
    exp.exportFunnelReport.mockRejectedValue(new Error('funnel API down'));
    const { getByText } = wrap(<AnalyticsDashboard />);
    fireEvent.click(getByText('Download Funnel Report'));

    await waitFor(() =>
      expect(exp.toast).toHaveBeenCalledWith({ title: 'Export failed', description: 'funnel API down', variant: 'destructive' }),
    );
    expect(exp.exportFunnelReport.mock.calls[0][0]).toBe('t1');
  });
});
