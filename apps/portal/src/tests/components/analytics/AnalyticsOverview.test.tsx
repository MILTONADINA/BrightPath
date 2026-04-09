import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/hooks/useDashboardData', () => ({
  useDashboardOverview: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/api/analytics', () => ({
  fetchAnalyticsOverview: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/analytics/AcademicAnalytics', () => ({
  AcademicAnalytics: (props: any) => <div data-testid="AcademicAnalytics">{props.children || 'AcademicAnalytics'}</div>
}));

vi.mock('@/components/analytics/AttendanceAnalytics', () => ({
  AttendanceAnalytics: (props: any) => <div data-testid="AttendanceAnalytics">{props.children || 'AttendanceAnalytics'}</div>
}));

vi.mock('@/components/analytics/FinancialAnalytics', () => ({
  FinancialAnalytics: (props: any) => <div data-testid="FinancialAnalytics">{props.children || 'FinancialAnalytics'}</div>
}));

vi.mock('@/components/analytics/StudentAnalytics', () => ({
  StudentAnalytics: (props: any) => <div data-testid="StudentAnalytics">{props.children || 'StudentAnalytics'}</div>
}));

vi.mock('@/components/analytics/AnalyticsExportDialog', () => ({
  AnalyticsExportDialog: (props: any) => <div data-testid="AnalyticsExportDialog">{props.children || 'AnalyticsExportDialog'}</div>
}));

import { AnalyticsOverview } from '@/components/analytics/AnalyticsOverview';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AnalyticsOverview', () => {
  it('renders AnalyticsOverview without crashing', () => {
    const { container } = wrap(<AnalyticsOverview />);
    expect(container).toBeTruthy();
  });
});
