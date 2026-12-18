import { describe, it, expect, vi } from 'vitest';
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

import { TimedOutView, NoRolesView } from '@/pages/SetupRequiredDiagnosisViews';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TimedOutView', () => {
  it('TimedOutView shows its heading and routes Complete School Setup and Sign Out to their callbacks', () => {
    const onCompleteSetup = vi.fn();
    const onLogout = vi.fn();
    wrap(<TimedOutView onCompleteSetup={onCompleteSetup} onContactSupport={vi.fn()} onLogout={onLogout} />);
    expect(screen.getByRole('heading', { name: 'Taking Longer Than Expected' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Complete School Setup' }));
    expect(onCompleteSetup).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
  });

  it('NoRolesView shows the pending-role heading and routes Contact Support and Sign Out to their callbacks', () => {
    const onContactSupport = vi.fn();
    const onLogout = vi.fn();
    const onCompleteSetup = vi.fn();
    wrap(<NoRolesView onCompleteSetup={onCompleteSetup} onContactSupport={onContactSupport} onLogout={onLogout} />);
    expect(screen.getByRole('heading', { name: 'Role Assignment Pending' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Contact Support' }));
    expect(onContactSupport).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(onLogout).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Complete School Setup' })).toBeNull();
  });
});
