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

  it('shows a spinner first, then the fetched student, staff and school totals in their tiles', async () => {
    wrap(<UsageMonitoringTab />);
    expect(screen.getByTestId('loadingspinner')).toBeTruthy();

    const students = (await screen.findByText('Total Students')).closest('[data-testid="card"]');
    const staff = screen.getByText('Active Staff').closest('[data-testid="card"]');
    const schools = screen.getByText('Active Schools').closest('[data-testid="card"]');
    expect(students?.textContent).toContain('120');
    expect(staff?.textContent).toContain('40');
    expect(schools?.textContent).toContain('2');
    expect(fetchNetworkStats).toHaveBeenCalledTimes(1);
    expect(fetchNetworkStats).toHaveBeenCalledWith();
    expect(screen.queryByTestId('loadingspinner')).toBeNull();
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
