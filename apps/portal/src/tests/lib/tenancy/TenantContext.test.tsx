/**
 * Tests for lib/tenancy/TenantContext.tsx
 *
 * Tests the TenantProvider component and useTenantContext hook.
 */

import React from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// ── Mocks ──────────────────────────────────────────────────────────────────

const mockUseAuth = vi.fn();
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

const mockResolve = vi.fn();
vi.mock('@/lib/tenancy/TenantResolver', () => ({
  tenantResolver: { resolve: (...args: unknown[]) => mockResolve(...args) },
}));

import { TenantProvider, useTenantContext } from '@/lib/tenancy/TenantContext';
import type { TenantInfo } from '@/lib/tenancy/TenantResolver';

// ── Helpers ────────────────────────────────────────────────────────────────

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
}

function TestConsumer() {
  const { tenantInfo, isLoading } = useTenantContext();
  return (
    <div>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="tenant-id">{tenantInfo?.tenantId ?? 'null'}</span>
      <span data-testid="isolation">{tenantInfo?.isolationType ?? 'null'}</span>
    </div>
  );
}

function renderWithProvider(queryClient = makeQueryClient()) {
  return render(
    <QueryClientProvider client={queryClient}>
      <TenantProvider>
        <TestConsumer />
      </TenantProvider>
    </QueryClientProvider>,
  );
}

const FAKE_TENANT_INFO: TenantInfo = {
  tenantId: 'tenant-1', getCurrentTenantId: () => 'tenant-1',
  schemaName: null,
  isolationType: 'shared',
};

describe('TenantProvider + useTenantContext', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('provides null tenantInfo when no profile is available', async () => {
    mockUseAuth.mockReturnValue({ profile: null });
    renderWithProvider();
    await waitFor(() => {
      expect(screen.getByTestId('tenant-id').textContent).toBe('null');
    });
  });

  it('provides null tenantInfo when profile has no tenant_id', async () => {
    mockUseAuth.mockReturnValue({ profile: { id: 'user-1' } });
    renderWithProvider();
    await waitFor(() => {
      expect(screen.getByTestId('tenant-id').textContent).toBe('null');
    });
  });

  it('resolves and provides tenant info when profile has tenant_id', async () => {
    mockUseAuth.mockReturnValue({ profile: { id: 'user-1', tenant_id: 'tenant-1' } });
    mockResolve.mockResolvedValue(FAKE_TENANT_INFO);

    renderWithProvider();

    await waitFor(() => {
      expect(screen.getByTestId('tenant-id').textContent).toBe('tenant-1');
      expect(screen.getByTestId('isolation').textContent).toBe('shared');
    });
  });

  it('calls tenantResolver.resolve with the correct tenant_id', async () => {
    mockUseAuth.mockReturnValue({ profile: { id: 'user-1', tenant_id: 'tid-42' } });
    mockResolve.mockResolvedValue({ ...FAKE_TENANT_INFO, tenantId: 'tid-42' });

    renderWithProvider();

    await waitFor(() => expect(mockResolve).toHaveBeenCalledWith('tid-42'));
  });

  it('query is not enabled when no tenant_id on profile', async () => {
    mockUseAuth.mockReturnValue({ profile: { id: 'user-1' } }); // no tenant_id
    renderWithProvider();
    await waitFor(() => {
      // resolve should never be called since the query is disabled
      expect(mockResolve).not.toHaveBeenCalled();
    });
  });

  it('provides isLoading=false once data is resolved', async () => {
    mockUseAuth.mockReturnValue({ profile: { id: 'user-1', tenant_id: 'tenant-1' } });
    mockResolve.mockResolvedValue(FAKE_TENANT_INFO);

    renderWithProvider();

    await waitFor(() => {
      expect(screen.getByTestId('loading').textContent).toBe('false');
    });
  });

  it('renders children correctly', async () => {
    mockUseAuth.mockReturnValue({ profile: null });
    renderWithProvider();
    expect(screen.getByTestId('tenant-id')).toBeTruthy();
  });
});

describe('useTenantContext default values', () => {
  it('returns null tenantInfo and isLoading=true as default context values', async () => {
    // Render without TenantProvider to test the default context value
    mockUseAuth.mockReturnValue({ profile: null });
    const queryClient = makeQueryClient();

    function NoProviderConsumer() {
      const { tenantInfo, isLoading } = useTenantContext();
      return (
        <div>
          <span data-testid="default-loading">{String(isLoading)}</span>
          <span data-testid="default-tenant">{String(tenantInfo)}</span>
        </div>
      );
    }

    render(
      <QueryClientProvider client={queryClient}>
        <NoProviderConsumer />
      </QueryClientProvider>,
    );

    // Default context has tenantInfo=null, isLoading=true
    expect(screen.getByTestId('default-tenant').textContent).toBe('null');
    expect(screen.getByTestId('default-loading').textContent).toBe('true');
  });
});
