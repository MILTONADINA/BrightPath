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

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const pr = vi.hoisted(() => ({ toast: vi.fn(), runAllChecks: vi.fn(), generateReport: vi.fn() }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: pr.toast }) }));

vi.mock('@/lib/productionValidation', () => ({
  validator: { runAllChecks: pr.runAllChecks, generateReport: pr.generateReport },
}));

vi.mock('@/lib/error-utils', () => ({
  getErrorMessage: (e: unknown) => (e instanceof Error ? e.message : 'unknown'),
}));

vi.mock('@/lib/utils/download', () => ({
  downloadBlob: vi.fn()
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/admin/DeploymentReadinessPanel', () => ({
  DeploymentReadinessPanel: (props: any) => <div data-testid="DeploymentReadinessPanel">{props.children || 'DeploymentReadinessPanel'}</div>
}));

import { ProductionReadinessPanel } from '@/components/admin/ProductionReadinessPanel';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ProductionReadinessPanel', () => {
  beforeEach(() => {
    pr.toast.mockReset();
    pr.runAllChecks.mockReset();
  });

  it('offers the quick check and deployment tabs and runs nothing until asked', () => {
    const { getByText, getByRole, queryByText } = wrap(<ProductionReadinessPanel />);
    expect(getByText('Quick Check')).toBeInTheDocument();
    expect(getByText('Production Readiness Validation')).toBeInTheDocument();
    expect(getByRole('button', { name: /Run Validation/ })).toBeEnabled();
    expect(queryByText('Download Report')).toBeNull();
    expect(pr.runAllChecks).not.toHaveBeenCalled();
  });

  it('runs every check, shows NOT READY with per-category messages and warns about failures', async () => {
    pr.runAllChecks.mockResolvedValue([
      { category: 'Database', status: 'pass', message: 'Connected' },
      { category: 'Payments', status: 'fail', message: 'Webhook secret missing' },
    ]);
    const { getByRole, findByText, getByText } = wrap(<ProductionReadinessPanel />);
    fireEvent.click(getByRole('button', { name: /Run Validation/ }));

    expect(await findByText('Webhook secret missing')).toBeInTheDocument();
    expect(getByText('Connected')).toBeInTheDocument();
    expect(getByText(/NOT READY/)).toBeInTheDocument();
    expect(getByText('Download Report')).toBeInTheDocument();
    expect(pr.toast).toHaveBeenCalledWith({ title: 'Issues Found', description: '1 critical issues need attention', variant: 'destructive' });
  });

  it('reports a validation run that throws', async () => {
    pr.runAllChecks.mockRejectedValue(new Error('validator crashed'));
    const { getByRole } = wrap(<ProductionReadinessPanel />);
    fireEvent.click(getByRole('button', { name: /Run Validation/ }));
    await waitFor(() =>
      expect(pr.toast).toHaveBeenCalledWith({ title: 'Validation Failed', description: 'validator crashed', variant: 'destructive' }),
    );
  });
});
