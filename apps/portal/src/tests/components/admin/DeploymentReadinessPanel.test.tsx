import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const dr = vi.hoisted(() => ({
  runAllChecks: vi.fn(),
  getScore: vi.fn(),
  generateReport: vi.fn(),
}));
vi.mock('@/lib/productionValidation', () => ({
  validator: { runAllChecks: dr.runAllChecks, getScore: dr.getScore, generateReport: dr.generateReport },
}));

vi.mock('@/lib/utils/download', () => ({
  downloadBlob: vi.fn()
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/admin/deploymentStatusHelpers', () => ({
  getStatusIcon: (props: any) => <div data-testid="getStatusIcon">{props.children || 'getStatusIcon'}</div>,
  getStatusBadge: (props: any) => <div data-testid="getStatusBadge">{props.children || 'getStatusBadge'}</div>
}));

import { DeploymentReadinessPanel } from '@/components/admin/DeploymentReadinessPanel';
import type { ValidationResult } from '@/lib/productionValidation/types';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DeploymentReadinessPanel', () => {
  it('starts with only the run button, then shows score, counts and a blocking alert after a run with a failure', async () => {
    const results: ValidationResult[] = [
      { category: 'Security headers', status: 'pass', message: 'ok' },
      { category: 'Env vars', status: 'warning', message: 'optional var missing' },
      { category: 'Database', status: 'fail', message: 'unreachable' },
    ];
    dr.runAllChecks.mockResolvedValue(results);
    dr.getScore.mockReturnValue(55);
    wrap(<DeploymentReadinessPanel />);
    expect(screen.getByText('Deployment Readiness Testing')).toBeInTheDocument();
    expect(screen.queryByText('Download Report')).toBeNull();
    expect(screen.queryByText('Deployment Readiness Score')).toBeNull();

    fireEvent.click(screen.getByText('Run Deployment Tests'));
    expect(await screen.findByText('55%')).toBeInTheDocument();
    expect(dr.runAllChecks).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Download Report')).toBeInTheDocument();
    expect(screen.getByText(/1 critical issue\(s\) must be resolved/)).toBeInTheDocument();
    expect(screen.queryByText(/is ready for production deployment!/)).toBeNull();
    for (const r of results) expect(screen.getByText(r.category)).toBeInTheDocument();
  });
});
