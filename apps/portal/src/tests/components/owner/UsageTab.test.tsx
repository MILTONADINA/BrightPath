import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { NetworkStats } from '@/lib/api/owner';

const st = vi.hoisted(() => ({
  tenantId: 't1' as string | null,
  fetchNetworkStats: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: st.tenantId ? { id: 'u1', tenant_id: st.tenantId } : null }),
}));

vi.mock('@/lib/api/owner', () => ({ fetchNetworkStats: st.fetchNetworkStats }));

import { UsageTab } from '@/components/owner/UsageTab';

const stats: NetworkStats = { totalSchools: 4, totalStudents: 1250, totalStaff: 87 };

function renderIt() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <UsageTab />
    </QueryClientProvider>,
  );
}

function valueFor(title: string): string {
  const card = screen.getByText(title).parentElement?.parentElement;
  if (!card) throw new Error(`card ${title} not found`);
  return card.textContent ?? '';
}

beforeEach(() => {
  st.tenantId = 't1';
  st.fetchNetworkStats.mockReset().mockResolvedValue(stats);
});

describe('UsageTab (delegates to UsageMonitoringTab)', () => {
  it('shows a loading indicator while network stats are fetched', () => {
    st.fetchNetworkStats.mockReturnValue(new Promise<NetworkStats>(() => undefined));
    renderIt();
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(screen.queryByText('Total Students')).toBeNull();
  });

  it('shows the measured student, staff and school totals from the network stats call', async () => {
    renderIt();
    expect(await screen.findByText('Total Students')).toBeInTheDocument();
    expect(st.fetchNetworkStats).toHaveBeenCalledTimes(1);
    expect(st.fetchNetworkStats).toHaveBeenCalledWith();
    expect(valueFor('Total Students')).toContain('1250');
    expect(valueFor('Active Staff')).toContain('87');
    expect(valueFor('Active Schools')).toContain('4');
    expect(screen.getByText(/metering is not yet available/)).toBeInTheDocument();
  });

  it('shows an error with retry and no totals when the stats call fails; retry refetches', async () => {
    st.fetchNetworkStats.mockRejectedValueOnce(new Error('403 Forbidden'));
    renderIt();
    expect(await screen.findByText('Network usage could not be loaded')).toBeInTheDocument();
    expect(screen.getByText('No usage totals are shown because the measurement failed.')).toBeInTheDocument();
    expect(screen.queryByText('Total Students')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    await waitFor(() => expect(st.fetchNetworkStats).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Total Students')).toBeInTheDocument();
  });

  it('without a tenant it does not call the API and shows nothing measured', async () => {
    st.tenantId = null;
    renderIt();
    expect(st.fetchNetworkStats).not.toHaveBeenCalled();
    expect(await screen.findByText('Usage has not been measured for this organisation yet.')).toBeInTheDocument();
  });
});
