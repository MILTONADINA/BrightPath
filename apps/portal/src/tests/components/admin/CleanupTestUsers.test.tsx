import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const toast = vi.fn();
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast }) }));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { delete: vi.fn() },
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import { CleanupTestUsers, CLEANUP_DISABLED_MESSAGE } from '@/components/admin/CleanupTestUsers';
import { backendApi } from '@/lib/api/backendApi';

const httpError = (status: number) => {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('Request failed', 'ERR_BAD_REQUEST', config, null, {
    status, statusText: '', headers: {}, config, data: {},
  });
};

const confirmCleanup = () => {
  fireEvent.click(screen.getByText('Cleanup Test Data'));
  fireEvent.click(screen.getByText('Yes, Delete Test Data'));
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CleanupTestUsers', () => {
  it('renders CleanupTestUsers without crashing', () => {
    const { container } = wrap(<CleanupTestUsers />);
    expect(container).toBeTruthy();
  });

  it('shows the disabled-in-this-build notice on a 404 instead of a failure toast', async () => {
    toast.mockClear();
    vi.mocked(backendApi.delete).mockRejectedValueOnce(httpError(404));
    wrap(<CleanupTestUsers />);
    confirmCleanup();
    expect(await screen.findByText(CLEANUP_DISABLED_MESSAGE)).toBeTruthy();
    expect(CLEANUP_DISABLED_MESSAGE).toBe('Test-data cleanup is disabled in this build');
    expect(toast).not.toHaveBeenCalled();
  });

  it('still reports a non-404 failure as a destructive toast', async () => {
    toast.mockClear();
    vi.mocked(backendApi.delete).mockRejectedValueOnce(httpError(500));
    wrap(<CleanupTestUsers />);
    confirmCleanup();
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Cleanup Failed', variant: 'destructive' }),
      ),
    );
    expect(screen.queryByText(CLEANUP_DISABLED_MESSAGE)).toBeNull();
  });
});
