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

import { SidebarProvider, Sidebar, SidebarTrigger, SidebarHeader, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarGroupContent, SidebarMenu, SidebarMenuItem, SidebarMenuButton, SidebarMenuSub, SidebarMenuSubItem, SidebarMenuSubButton } from '@/components/ui/sidebar';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SidebarProvider', () => {
  it('renders SidebarProvider without crashing', () => {
    const { container } = wrap(<SidebarProvider />);
    expect(container).toBeTruthy();
  });

  it('renders Sidebar without crashing', () => {
    const { container } = wrap(<Sidebar />);
    expect(container).toBeTruthy();
  });

  it('renders SidebarTrigger without crashing', () => {
    const { container } = wrap(<SidebarTrigger />);
    expect(container).toBeTruthy();
  });

  it('renders SidebarHeader without crashing', () => {
    const { container } = wrap(<SidebarHeader />);
    expect(container).toBeTruthy();
  });

  it('renders SidebarContent without crashing', () => {
    const { container } = wrap(<SidebarContent />);
    expect(container).toBeTruthy();
  });

  it('renders SidebarFooter without crashing', () => {
    const { container } = wrap(<SidebarFooter />);
    expect(container).toBeTruthy();
  });

  it('renders SidebarGroup without crashing', () => {
    const { container } = wrap(<SidebarGroup />);
    expect(container).toBeTruthy();
  });

  it('renders SidebarGroupLabel without crashing', () => {
    const { container } = wrap(<SidebarGroupLabel />);
    expect(container).toBeTruthy();
  });

  it('renders SidebarGroupContent without crashing', () => {
    const { container } = wrap(<SidebarGroupContent />);
    expect(container).toBeTruthy();
  });

  it('renders SidebarMenu without crashing', () => {
    const { container } = wrap(<SidebarMenu />);
    expect(container).toBeTruthy();
  });

  it('renders SidebarMenuItem without crashing', () => {
    const { container } = wrap(<SidebarMenuItem />);
    expect(container).toBeTruthy();
  });

  it('renders SidebarMenuButton without crashing', () => {
    const { container } = wrap(<SidebarMenuButton />);
    expect(container).toBeTruthy();
  });

  it('renders SidebarMenuSub without crashing', () => {
    const { container } = wrap(<SidebarMenuSub />);
    expect(container).toBeTruthy();
  });

  it('renders SidebarMenuSubItem without crashing', () => {
    const { container } = wrap(<SidebarMenuSubItem />);
    expect(container).toBeTruthy();
  });

  it('renders SidebarMenuSubButton without crashing', () => {
    const { container } = wrap(<SidebarMenuSubButton />);
    expect(container).toBeTruthy();
  });
});
