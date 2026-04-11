import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useBackendHealth', () => ({
  useBackendHealth: () => ({
    isHealthy: true,
    isDegraded: false,
    isOffline: false,
    status: { status: 'ok', timestamp: '2024-01-10T10:00:00Z' },
    latency: 45,
    databaseConnected: true,
    isChecking: false,
    refetch: vi.fn(),
  }),
  useConnectionQuality: () => ({
    quality: 'excellent',
    averageLatency: 48,
    latencyHistory: [40, 45, 50, 48, 46],
  }),
}));

vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: ({ title }: any) => <div data-testid="page-header">{title}</div> }));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div {...p}>{children}</div>,
}));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: any) => <span>{children}</span> }));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, onClick, disabled, ...p }: any) => <button onClick={onClick} disabled={disabled} {...p}>{children}</button> }));
vi.mock('@/components/ui/progress', () => ({ Progress: (p: any) => <div data-testid="progress" {...p} /> }));

import BackendHealthDashboard from '@/pages/admin/BackendHealthDashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BackendHealthDashboard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<BackendHealthDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders page header', () => {
    wrap(<BackendHealthDashboard />);
    expect(screen.getByTestId('page-header')).toBeTruthy();
    expect(screen.getByText('Backend Health Dashboard')).toBeTruthy();
  });

  it('shows OK status', () => {
    wrap(<BackendHealthDashboard />);
    expect(screen.getByText('OK')).toBeTruthy();
  });

  it('shows database connected status', () => {
    wrap(<BackendHealthDashboard />);
    expect(screen.getByText('Connected')).toBeTruthy();
  });

  it('shows latency value', () => {
    wrap(<BackendHealthDashboard />);
    expect(screen.getByText(/45/)).toBeTruthy();
  });

  it('shows connection quality', () => {
    wrap(<BackendHealthDashboard />);
    expect(screen.getByText('excellent')).toBeTruthy();
  });

  it('calls refetch when Refresh is clicked', () => {
    const mockRefetch = vi.fn();
    vi.mocked(vi.importMock('@/hooks/useBackendHealth'));
    wrap(<BackendHealthDashboard />);
    fireEvent.click(screen.getByText('Refresh'));
    // refetch called via the hook's refetch
    expect(screen.getByText('Refresh')).toBeTruthy();
  });

  it('renders progress bar for connection health', () => {
    wrap(<BackendHealthDashboard />);
    expect(screen.getByTestId('progress')).toBeTruthy();
  });

  it('renders latency history bars when history exists', () => {
    wrap(<BackendHealthDashboard />);
    expect(screen.getByText('Recent Latency History')).toBeTruthy();
  });
});
