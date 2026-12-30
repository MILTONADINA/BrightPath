import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AuditLogEntry } from '@/lib/api/platform';

const st = vi.hoisted(() => ({ fetchPlatformAuditLogs: vi.fn() }));

vi.mock('@/lib/api/platform', () => ({ fetchPlatformAuditLogs: st.fetchPlatformAuditLogs }));

import { PlatformActivityFeed } from '@/components/owner/PlatformActivityFeed';

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

const created: AuditLogEntry = {
  id: 'a1',
  action: 'tenant_created',
  entity_type: 'tenant',
  entity_id: 'e1',
  tenant_id: 'abcdef1234567890',
  metadata: { description: 'Kisumu Girls onboarded' },
  created_at: minutesAgo(5),
};
const suspended: AuditLogEntry = {
  id: 'a2',
  action: 'subscription_suspended',
  entity_type: 'billing_account',
  metadata: { description: '' },
  created_at: minutesAgo(120),
};

function renderIt() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PlatformActivityFeed />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  st.fetchPlatformAuditLogs.mockReset().mockResolvedValue([created, suspended]);
});

describe('PlatformActivityFeed', () => {
  it('requests the latest 20 platform audit logs', async () => {
    renderIt();
    await waitFor(() => expect(st.fetchPlatformAuditLogs).toHaveBeenCalledWith(20));
    expect(st.fetchPlatformAuditLogs).toHaveBeenCalledTimes(1);
  });

  it('shows neither events nor the empty message while loading', () => {
    st.fetchPlatformAuditLogs.mockReturnValue(new Promise<AuditLogEntry[]>(() => undefined));
    renderIt();
    expect(screen.getByText('Recent Activity')).toBeInTheDocument();
    expect(screen.queryByText('No recent activity')).toBeNull();
    expect(screen.queryByText('Tenant Created')).toBeNull();
  });

  it('renders each event with humanised action and entity, relative time, description and truncated tenant', async () => {
    renderIt();
    expect(await screen.findByText('Tenant Created')).toBeInTheDocument();
    expect(screen.getByText('Tenant')).toBeInTheDocument();
    expect(screen.getByText('5 minutes ago')).toBeInTheDocument();
    expect(screen.getByText('Kisumu Girls onboarded')).toBeInTheDocument();
    expect(screen.getByText('Tenant: abcdef12...')).toBeInTheDocument();
    expect(screen.getByText('Subscription Suspended')).toBeInTheDocument();
    expect(screen.getByText('Billing Account')).toBeInTheDocument();
    expect(screen.getByText('about 2 hours ago')).toBeInTheDocument();
    expect(screen.getAllByText(/^Tenant: /)).toHaveLength(1);
  });

  it('shows the empty state when no activity is returned', async () => {
    st.fetchPlatformAuditLogs.mockResolvedValue([]);
    renderIt();
    expect(await screen.findByText('No recent activity')).toBeInTheDocument();
  });

});
