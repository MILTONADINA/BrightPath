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

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const consent = vi.hoisted(() => ({ hasConsent: vi.fn(), grantConsent: vi.fn(), revokeConsent: vi.fn() }));
vi.mock('@/lib/consents/consentService', () => ({ consentService: consent }));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ retry }: any) => <button onClick={retry}>Retry consents</button> }));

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

import ConsentManagement from '@/pages/ConsentManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ConsentManagement', () => {
  beforeEach(() => { vi.clearAllMocks(); qc.clear(); consent.hasConsent.mockResolvedValue(false); });

  it('renders without crashing', () => {
    const { container } = wrap(<ConsentManagement />);
    expect(container).toBeTruthy();
  });

  it('does not expose false editable consent defaults when the read fails and supports retry', async () => {
    consent.hasConsent.mockRejectedValue(new Error('consents unavailable'));
    wrap(<ConsentManagement />);
    const retry = await screen.findByRole('button', { name: 'Retry consents' });
    expect(screen.queryAllByTestId('switch')).toHaveLength(0);
    fireEvent.click(retry);
    await waitFor(() => expect(consent.hasConsent.mock.calls.length).toBeGreaterThanOrEqual(8));
  });
});
