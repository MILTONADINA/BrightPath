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

import { Toast, ToastProvider, ToastViewport, ToastTitle, ToastDescription, ToastClose, ToastAction } from '@/components/ui/toast';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('Toast', () => {
  it('renders Toast without crashing', () => {
    const { container } = wrap(<Toast />);
    expect(container).toBeTruthy();
  });

  it('renders ToastProvider without crashing', () => {
    const { container } = wrap(<ToastProvider><span>content</span></ToastProvider>);
    expect(container).toBeTruthy();
  });

  it('renders ToastViewport without crashing', () => {
    const { container } = wrap(<ToastViewport />);
    expect(container).toBeTruthy();
  });

  it('renders ToastTitle without crashing', () => {
    const { container } = wrap(<ToastTitle><span>content</span></ToastTitle>);
    expect(container).toBeTruthy();
  });

  it('renders ToastDescription without crashing', () => {
    const { container } = wrap(<ToastDescription><span>content</span></ToastDescription>);
    expect(container).toBeTruthy();
  });

  it('renders ToastClose without crashing', () => {
    const { container } = wrap(<ToastClose />);
    expect(container).toBeTruthy();
  });

  it('renders ToastAction without crashing', () => {
    const { container } = wrap(<ToastAction><span>content</span></ToastAction>);
    expect(container).toBeTruthy();
  });
});
