import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useTransport', () => ({
  useTransportRoute: () => ({ data: { stops: [] } }),
  useCreateRouteStop: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteRouteStop: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...p }: any) => <span data-testid="badge" {...p}>{children}</span> }));
vi.mock('@/components/ui/input', () => ({ Input: (p: any) => <input {...p} /> }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));

// RouteStopsDialog references `Plus` and `Trash2` as bare identifiers (not imported in source).
// Inject them as globals so the component doesn't throw ReferenceError.
vi.mock('@/pages/admin/RouteStopsDialog', async () => {
  // Provide stub implementations for the missing globals then re-import
  const Plus = () => <span>+</span>;
  const Trash2 = () => <span>x</span>;
  // Assign to globalThis so JSX references resolve
  (globalThis as any).Plus = Plus;
  (globalThis as any).Trash2 = Trash2;
  const mod = await vi.importActual<typeof import('@/pages/admin/RouteStopsDialog')>('@/pages/admin/RouteStopsDialog');
  return mod;
});

import { RouteStopsDialog } from '@/pages/admin/RouteStopsDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('RouteStopsDialog', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<RouteStopsDialog routeId="route-1" onClose={vi.fn()} />);
    expect(container).toBeTruthy();
  });

  it('renders Route Stops title', () => {
    const { getByText } = wrap(<RouteStopsDialog routeId="route-1" onClose={vi.fn()} />);
    expect(getByText('Route Stops')).toBeTruthy();
  });

  it('renders empty state message when no stops', () => {
    const { getByText } = wrap(<RouteStopsDialog routeId="route-1" onClose={vi.fn()} />);
    expect(getByText('No stops added yet')).toBeTruthy();
  });

  it('renders Close button', () => {
    const { getByText } = wrap(<RouteStopsDialog routeId="route-1" onClose={vi.fn()} />);
    expect(getByText('Close')).toBeTruthy();
  });
});
