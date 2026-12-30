import { describe, it, expect, vi } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/mobile/BottomNavigation', () => ({
  BottomNavigation: (props: any) => <div data-testid="BottomNavigation">{props.children || 'BottomNavigation'}</div>
}));

import { MobileLayout } from '@/components/mobile/MobileLayout';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MobileLayout', () => {
  const setWidth = (width: number) => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: width });
  };

  it('renders children in main and shows bottom navigation only below 768px, following resizes', () => {
    setWidth(1024);
    wrap(<MobileLayout><span>content</span></MobileLayout>);
    expect(screen.getByRole('main')).toHaveTextContent('content');
    expect(screen.queryByTestId('BottomNavigation')).toBeNull();

    act(() => { setWidth(375); window.dispatchEvent(new Event('resize')); });
    expect(screen.getByTestId('BottomNavigation')).toBeInTheDocument();

    act(() => { setWidth(800); window.dispatchEvent(new Event('resize')); });
    expect(screen.queryByTestId('BottomNavigation')).toBeNull();
  });

  it('never shows bottom navigation on mobile when showBottomNav is false', () => {
    setWidth(375);
    wrap(<MobileLayout showBottomNav={false}><span>content</span></MobileLayout>);
    expect(screen.getByRole('main')).toHaveTextContent('content');
    expect(screen.queryByTestId('BottomNavigation')).toBeNull();
  });
});
