import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const getMock = vi.fn();
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: (...a: unknown[]) => getMock(...a) } }));

const fetchActivePlanInstances = vi.fn();
const fetchPlanTemplates = vi.fn();
const fetchUpgradeRequests = vi.fn();
vi.mock('@/lib/api/owner', () => ({
  fetchActivePlanInstances: () => fetchActivePlanInstances(),
  fetchPlanTemplates: () => fetchPlanTemplates(),
  fetchUpgradeRequests: () => fetchUpgradeRequests(),
}));

const fetchNetworkMetrics = vi.fn();
vi.mock('@/lib/api/owner/network-and-analytics', () => ({
  fetchNetworkMetrics: () => fetchNetworkMetrics(),
}));

import { OwnerQuickStats } from '@/components/owner/OwnerQuickStats';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <OwnerQuickStats />
    </QueryClientProvider>,
  );
};

describe('OwnerQuickStats', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getMock.mockResolvedValue({ data: [{ id: 'o1', currency: 'KES' }, { id: 'o2' }] });
    fetchActivePlanInstances.mockResolvedValue([{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }]);
    fetchPlanTemplates.mockResolvedValue([{ id: 't1' }, { id: 't2' }]);
    fetchNetworkMetrics.mockResolvedValue({
      attendance_rate: 0,
      collection_rate: 0,
      total_revenue: 450000,
      total_invoiced: 500000,
      currency: 'USD',
    });
    fetchUpgradeRequests.mockResolvedValue([
      { id: 'r1', status: 'pending' },
      { id: 'r2', status: 'approved' },
      { id: 'r3', status: 'pending' },
      { id: 'r4', status: 'pending' },
      { id: 'r5', status: 'pending' },
    ]);
  });

  it('renders real fetched values, not hardcoded mock figures', async () => {
    wrap();
    // Organizations = 2 real orgs (NOT the old hardcoded 24)
    await waitFor(() =>
      expect(screen.getByText('2 organizations in network')).toBeTruthy(),
    );
    // Active plans = 3, templates available = 2
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('2 templates available')).toBeTruthy();
    // Pending requests = 4 of 5 (only status==='pending')
    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('Require attention')).toBeTruthy();
    // Revenue derived from network metrics (real number, currency formatted)
    expect(screen.getByText(/450,000/)).toBeTruthy();
    expect(screen.getByText(/\$/)).toBeTruthy();
    // The fabricated literals must be gone.
    expect(screen.queryByText('24')).toBeNull();
    expect(screen.queryByText('KES 1.2M')).toBeNull();
    expect(screen.queryByText('+3 this month')).toBeNull();
    expect(screen.queryByText('+12% from last month')).toBeNull();
  });

  it('shows zero/empty states for empty data', async () => {
    getMock.mockResolvedValue({ data: [] });
    fetchActivePlanInstances.mockResolvedValue([]);
    fetchPlanTemplates.mockResolvedValue([]);
    fetchUpgradeRequests.mockResolvedValue([]);
    fetchNetworkMetrics.mockResolvedValue({
      attendance_rate: 0,
      collection_rate: 0,
      total_revenue: 0,
      total_invoiced: 0,
      currency: 'USD',
    });
    wrap();
    await waitFor(() => expect(screen.getByText('None pending')).toBeTruthy());
    expect(screen.getByText('0 organizations in network')).toBeTruthy();
    expect(screen.getByText('0 templates available')).toBeTruthy();
  });

  it('does not borrow an arbitrary organization currency when the metric omits its unit', async () => {
    getMock.mockResolvedValue({ data: [{ id: 'o1', currency: 'KES' }] });
    fetchNetworkMetrics.mockResolvedValue({
      attendance_rate: 0,
      collection_rate: 0,
      total_revenue: 12345,
      total_invoiced: 15000,
      currency: null,
    });
    wrap();
    await waitFor(() =>
      expect(screen.getByText('Currency unavailable')).toBeTruthy(),
    );
    expect(screen.queryByText(/12,345/)).toBeNull();
  });
});
