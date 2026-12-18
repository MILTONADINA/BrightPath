import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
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

const aw = vi.hoisted(() => ({ rtl: vi.fn(), a11y: vi.fn(), realtime: vi.fn(), analytics: vi.fn() }));

vi.mock('@/hooks/useRTL', () => ({ useRTL: aw.rtl }));
vi.mock('@/hooks/useAccessibility', () => ({ useAccessibility: aw.a11y }));
vi.mock('@/hooks/useRealtimeNotifications', () => ({ useRealtimeNotifications: aw.realtime }));
vi.mock('@/hooks/useAnalyticsTracking', () => ({ useAnalyticsTracking: aw.analytics }));

import { AppWrapper } from '@/components/AppWrapper';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AppWrapper', () => {
  it('renders its children unchanged and initialises RTL, accessibility, analytics and realtime for the signed-in user', () => {
    const { getByText } = wrap(<AppWrapper><span>content</span></AppWrapper>);
    expect(getByText('content')).toBeInTheDocument();
    expect(aw.rtl).toHaveBeenCalled();
    expect(aw.a11y).toHaveBeenCalled();
    expect(aw.analytics).toHaveBeenCalled();
    expect(aw.realtime).toHaveBeenCalledWith('u1');
  });
});
