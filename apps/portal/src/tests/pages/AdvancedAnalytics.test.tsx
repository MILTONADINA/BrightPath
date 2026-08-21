import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const { templateQuery } = vi.hoisted(() => ({
  templateQuery: {
    templates: [] as Array<Record<string, unknown>>,
    isLoading: false,
    error: null as Error | null,
    refetch: vi.fn(),
    deleteTemplate: vi.fn(),
  },
}));

vi.mock('@/hooks/useReportTemplates', () => ({
  useReportTemplates: () => templateQuery,
}));

vi.mock('@/components/analytics/ReportBuilder', () => ({
  ReportBuilder: ({ children, ...props }: any) => <div data-testid="reportbuilder" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, variant: _variant, size: _size, sx: _sx, ...props }: any) => <button {...props}>{children}</button>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value: _value, onValueChange: _onValueChange, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, value: _value, sx: _sx, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, value: _value, ...props }: any) => <button {...props}>{children}</button>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message, retry, retryLabel }: any) => (
    <div role="alert"><span>{title}</span><span>{message}</span><button onClick={retry}>{retryLabel}</button></div>
  ),
}));

import AdvancedAnalytics from '@/pages/AdvancedAnalytics';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AdvancedAnalytics', () => {
  beforeEach(() => {
    templateQuery.templates = [];
    templateQuery.isLoading = false;
    templateQuery.error = null;
    templateQuery.refetch.mockReset();
    templateQuery.deleteTemplate.mockReset();
  });

  it('renders a retryable template outage, not the empty state, and blocks creation', () => {
    templateQuery.error = new Error('template service offline');

    const { getByRole, getByText, queryByTestId, queryByText } = wrap(<AdvancedAnalytics />);

    expect(getByRole('alert').textContent).toContain('Report templates unavailable');
    expect(getByRole('alert').textContent).toContain('Templates could not be loaded');
    expect(queryByText('No report templates yet')).toBeNull();
    expect(getByRole('button', { name: 'Report Builder' })).toBeDisabled();
    expect(queryByTestId('reportbuilder')).toBeNull();
    fireEvent.click(getByText('Retry templates'));
    expect(templateQuery.refetch).toHaveBeenCalledTimes(1);
  });

  it('preserves the genuine successful empty-template state', () => {
    const { getByRole, getByText, queryByRole } = wrap(<AdvancedAnalytics />);

    expect(queryByRole('alert')).toBeNull();
    expect(getByText('No report templates yet')).toBeTruthy();
    expect(getByRole('button', { name: 'Report Builder' })).not.toBeDisabled();
  });

  it('preserves successful tagged template content and its delete action', () => {
    templateQuery.templates = [{
      id: 'template-tagged-1',
      name: 'TAGGED ENROLMENT REPORT',
      description: 'Beyond the empty state',
      report_type: 'enrollment',
    }];

    const { getByRole, getByText, queryByRole } = wrap(<AdvancedAnalytics />);

    expect(queryByRole('alert')).toBeNull();
    expect(getByText('TAGGED ENROLMENT REPORT')).toBeTruthy();
    expect(getByText('Beyond the empty state')).toBeTruthy();
    expect(getByRole('button', { name: 'Delete TAGGED ENROLMENT REPORT' })).toBeTruthy();
  });
});
