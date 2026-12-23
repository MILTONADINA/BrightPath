import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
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

let mockPacksError: Error | null = null;
const mockPacksRefetch = vi.fn();

vi.mock('@/hooks/useOfflinePacks', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const hookReturn = { packs: [], isLoading: false, canDownload: false, downloadPack: vi.fn(), mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && key.startsWith('use')
      ? () => ({ ...hookReturn, error: mockPacksError, refetch: mockPacksRefetch })
      : val;
  }
  return mocked;
});

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div><span>{title}</span><button onClick={retry}>Retry</button></div>
  ),
}));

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
  beforeEach(() => {
    mockPacksError = null;
    mockPacksRefetch.mockReset();
  });

  it('shows "No offline packs available" (and no error) for a successful empty catalog', () => {
    wrap(<OfflinePacksPage />);
    expect(screen.getByText('No offline packs available')).toBeInTheDocument();
    expect(screen.queryByText('Failed to load offline packs')).toBeNull();
    expect(screen.queryByText(/^OfflinePackCard-/)).toBeNull();
  });

  it('renders a retryable error instead of an empty catalog when the read fails', () => {
    mockPacksError = new Error('catalog unavailable');

    wrap(<OfflinePacksPage />);

    expect(screen.getByText('Failed to load offline packs')).toBeTruthy();
    expect(screen.queryByText('No offline packs available')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mockPacksRefetch).toHaveBeenCalledTimes(1);
  });
});
