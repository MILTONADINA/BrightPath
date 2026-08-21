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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/hooks/useOfflinePacks', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const hookReturn = { packs: [], isLoading: false, error: null, downloadPack: vi.fn(), mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() };
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && key.startsWith('use') ? () => hookReturn : val;
  }
  return mocked;
});

vi.mock('@/components/offline/OfflinePackCard', () => ({ OfflinePackCard: ({ pack }: any) => <div>OfflinePackCard-{pack.id}</div> }));
vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input {...props} /> }));

vi.mock('@mui/icons-material/Download', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/icons-material/Search', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/material/Box', () => ({ default: ({ children, component, ...props }: any) => { const Tag = component || 'div'; return <Tag {...props}>{children}</Tag>; } }));

import OfflinePacksPage from '@/pages/OfflinePacksPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('OfflinePacksPage', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<OfflinePacksPage />);
    expect(container).toBeTruthy();
  });
});
