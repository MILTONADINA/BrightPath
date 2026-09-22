import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const { fetchNetworkStats } = vi.hoisted(() => ({
  fetchNetworkStats: vi.fn(),
}));
vi.mock('@/lib/api/owner', () => ({ fetchNetworkStats }));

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

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

import { UsageMonitoringTab } from '@/components/owner/UsageMonitoringTab';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
};

describe('UsageMonitoringTab', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchNetworkStats.mockResolvedValue({
      totalSchools: 2,
      totalStaff: 40,
      totalStudents: 120,
    });
  });

  it('renders UsageMonitoringTab without crashing', () => {
    const { container } = wrap(<UsageMonitoringTab />);
    expect(container).toBeTruthy();
  });

  it('renders successful zero measurements as real zero values', async () => {
    fetchNetworkStats.mockResolvedValueOnce({
      totalSchools: 0,
      totalStaff: 0,
      totalStudents: 0,
    });
    wrap(<UsageMonitoringTab />);

    expect(await screen.findByText('Total Students')).toBeTruthy();
    expect(screen.getAllByText('0')).toHaveLength(3);
  });

  it('keeps a failed measurement visibly unknown and offers retry', async () => {
    fetchNetworkStats.mockRejectedValueOnce(new Error('network unavailable'));
    wrap(<UsageMonitoringTab />);

    expect(await screen.findByText('Network usage could not be loaded')).toBeTruthy();
    expect(screen.queryByText('Total Students')).toBeNull();
    expect(screen.getByRole('button', { name: /common\.retry/i })).toBeTruthy();
  });
});
