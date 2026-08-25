import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const flagMocks = vi.hoisted(() => ({ getAll: vi.fn(), toggle: vi.fn() }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/featureFlags', () => ({
  featureFlags: flagMocks
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message, retry }: any) => (
    <div><h2>{title}</h2><p>{message}</p><button onClick={retry}>Retry</button></div>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, ...props }: any) => <div data-testid="switch" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import FeatureFlagsManager from '@/pages/platform/FeatureFlagsManager';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);
};

describe('FeatureFlagsManager', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders a genuine successful empty inventory', async () => {
    flagMocks.getAll.mockResolvedValue([]);
    wrap(<FeatureFlagsManager />);
    expect(await screen.findByText('No feature flags configured.')).toBeTruthy();
    expect(screen.queryByText('Feature flags unavailable')).toBeNull();
  });

  it('renders the read error and retries instead of showing an empty inventory', async () => {
    flagMocks.getAll.mockRejectedValueOnce(new Error('both endpoints failed')).mockResolvedValueOnce([]);
    wrap(<FeatureFlagsManager />);

    expect(await screen.findByText('Feature flags unavailable')).toBeTruthy();
    expect(screen.queryByText('No feature flags configured.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(flagMocks.getAll).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('No feature flags configured.')).toBeTruthy();
  });
});
