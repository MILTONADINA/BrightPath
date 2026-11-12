/**
 * Tests for usePaymentGateways hook
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockFetchPaymentGateways = vi.fn();
const mockConfigurePaymentGateway = vi.fn();
const mockTogglePaymentGateway = vi.fn();
const mockFetchPaymentTransactions = vi.fn();

vi.mock('@/lib/api/financial', () => ({
  fetchPaymentGateways: (...args: unknown[]) => mockFetchPaymentGateways(...args),
  configurePaymentGateway: (...args: unknown[]) => mockConfigurePaymentGateway(...args),
  togglePaymentGateway: (...args: unknown[]) => mockTogglePaymentGateway(...args),
  fetchPaymentTransactions: (...args: unknown[]) => mockFetchPaymentTransactions(...args),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'user-1', tenant_id: 'tenant-1' },
    user: { id: 'user-1' },
  }),
}));

const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

import { usePaymentGateways, usePaymentTransactions } from '@/hooks/usePaymentGateways';

describe('usePaymentGateways', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  describe('gateways query', () => {
    it('fetches payment gateways', async () => {
      const gateways = [
        { id: 'gw-1', provider: 'mpesa', is_active: true },
        { id: 'gw-2', provider: 'stripe', is_active: false },
      ];
      mockFetchPaymentGateways.mockResolvedValue(gateways);

      const { result } = renderHook(() => usePaymentGateways(), { wrapper });

      await waitFor(() => expect(result.current.isLoading).toBe(false));

      expect(result.current.gateways).toEqual(gateways);
      expect(mockFetchPaymentGateways).toHaveBeenCalled();
    });

    it('returns undefined gateways while loading', () => {
      mockFetchPaymentGateways.mockReturnValue(new Promise(() => {}));

      const { result } = renderHook(() => usePaymentGateways(), { wrapper });

      expect(result.current.isLoading).toBe(true);
      expect(result.current.gateways).toBeUndefined();
    });
  });

  describe('configureGateway mutation', () => {
    it('configures a payment gateway and shows success toast', async () => {
      mockFetchPaymentGateways.mockResolvedValue([]);
      mockConfigurePaymentGateway.mockResolvedValue({ id: 'gw-new', provider: 'mpesa' });

      const { result } = renderHook(() => usePaymentGateways(), { wrapper });

      await act(async () => {
        result.current.configureGateway({
          gatewayId: 'gw-mpesa',
          provider: 'mpesa',
          config: { shortcode: '174379' },
          is_test_mode: true,
        });
      });

      await waitFor(() => expect(mockConfigurePaymentGateway).toHaveBeenCalled());

      // configurePaymentGateway(gatewayId, config) — provider/test-mode go to the audit log only.
      expect(mockConfigurePaymentGateway).toHaveBeenCalledWith('gw-mpesa', { shortcode: '174379' });
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Gateway Configured' })
      );
    });

    it('shows error toast on configure failure', async () => {
      mockFetchPaymentGateways.mockResolvedValue([]);
      mockConfigurePaymentGateway.mockRejectedValue(new Error('Config error'));

      const { result } = renderHook(() => usePaymentGateways(), { wrapper });

      await act(async () => {
        result.current.configureGateway({ gatewayId: 'gw-stripe', provider: 'stripe', config: {} });
      });

      await waitFor(() =>
        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({ title: 'Error configuring gateway', variant: 'destructive' })
        )
      );
    });
  });

  describe('toggleGateway mutation', () => {
    it('activates a gateway and shows success toast', async () => {
      mockFetchPaymentGateways.mockResolvedValue([
        { id: 'gw-1', provider: 'mpesa', is_active: false },
      ]);
      mockTogglePaymentGateway.mockResolvedValue({ id: 'gw-1', is_active: true });

      const { result } = renderHook(() => usePaymentGateways(), { wrapper });

      await act(async () => {
        result.current.toggleGateway({ id: 'gw-1', is_active: true });
      });

      await waitFor(() => expect(mockTogglePaymentGateway).toHaveBeenCalled());

      expect(mockTogglePaymentGateway).toHaveBeenCalledWith('gw-1', true);
      expect(mockToast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Gateway Activated' })
      );
    });

    it('deactivates a gateway and shows deactivated toast', async () => {
      mockFetchPaymentGateways.mockResolvedValue([{ id: 'gw-1', is_active: true }]);
      mockTogglePaymentGateway.mockResolvedValue({ id: 'gw-1', is_active: false });

      const { result } = renderHook(() => usePaymentGateways(), { wrapper });

      await act(async () => {
        result.current.toggleGateway({ id: 'gw-1', is_active: false });
      });

      await waitFor(() =>
        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({ title: 'Gateway Deactivated' })
        )
      );
    });

    it('shows error toast on toggle failure', async () => {
      mockFetchPaymentGateways.mockResolvedValue([]);
      mockTogglePaymentGateway.mockRejectedValue(new Error('Toggle error'));

      const { result } = renderHook(() => usePaymentGateways(), { wrapper });

      await act(async () => {
        result.current.toggleGateway({ id: 'gw-1', is_active: true });
      });

      await waitFor(() =>
        expect(mockToast).toHaveBeenCalledWith(
          expect.objectContaining({ title: 'Error toggling gateway', variant: 'destructive' })
        )
      );
    });
  });
});

describe('usePaymentTransactions', () => {
  let queryClient: QueryClient;

  const wrapper = ({ children }: { children: React.ReactNode }) =>
    React.createElement(QueryClientProvider, { client: queryClient }, children);

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  });

  it('fetches transactions without filters', async () => {
    const transactions = [
      { id: 'txn-1', amount: 5000, status: 'completed' },
      { id: 'txn-2', amount: 3000, status: 'pending' },
    ];
    mockFetchPaymentTransactions.mockResolvedValue({
      transactions,
      aggregates: [],
      total: transactions.length,
    });

    const { result } = renderHook(() => usePaymentTransactions(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.transactions).toEqual(transactions);
    expect(mockFetchPaymentTransactions).toHaveBeenCalledWith(undefined);
  });

  it('fetches transactions with status filter', async () => {
    mockFetchPaymentTransactions.mockResolvedValue({
      transactions: [{ id: 'txn-1', status: 'completed' }],
      aggregates: [],
      total: 1,
    });

    const { result } = renderHook(() => usePaymentTransactions({ status: 'completed' }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(mockFetchPaymentTransactions).toHaveBeenCalledWith({ status: 'completed' });
  });
});
