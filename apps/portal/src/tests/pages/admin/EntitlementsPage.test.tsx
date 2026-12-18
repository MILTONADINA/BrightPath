import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Entitlement } from '@/lib/entitlements/entitlementsService';

const h = vi.hoisted(() => ({
  getTenantEntitlements: vi.fn(),
  subscription: { status: 'active' } as { status: string } | null,
  planCatalog: { tier_name: 'premium' } as { tier_name: string } | null,
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));
vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({ subscription: h.subscription, planCatalog: h.planCatalog }),
}));
vi.mock('@/lib/entitlements/entitlementsService', () => ({
  getTenantEntitlements: (tenantId: string) => h.getTenantEntitlements(tenantId),
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => <button onClick={retry}>{title}</button>,
}));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import EntitlementsPage from '@/pages/admin/EntitlementsPage';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><EntitlementsPage /></QueryClientProvider>);
};

const rows: Entitlement[] = [
  { feature_key: 'sms_broadcast', is_enabled: true, limit_value: 5000 },
  { feature_key: 'ai_reports', is_enabled: false, limit_value: null },
];

describe('EntitlementsPage', () => {
  beforeEach(() => {
    h.getTenantEntitlements.mockReset();
    h.subscription = { status: 'active' };
    h.planCatalog = { tier_name: 'premium' };
  });

  it("reads the tenant's entitlements and lists each feature with its limit, plan and status", async () => {
    h.getTenantEntitlements.mockResolvedValue(rows);
    wrap();
    expect(await screen.findByText('sms broadcast')).toBeInTheDocument();
    expect(h.getTenantEntitlements).toHaveBeenCalledWith('t1');
    expect(screen.getByRole('heading', { name: 'Entitlements' })).toBeInTheDocument();
    expect(screen.getByText('2 entitlements')).toBeInTheDocument();
    expect(screen.getByText('sms broadcast').closest('tr')).toHaveTextContent((5000).toLocaleString());
    expect(screen.getByText('ai reports').closest('tr')).toHaveTextContent('∞');
    expect(screen.getByText('premium')).toBeInTheDocument();
    expect(screen.getByText('active')).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows plan and status as unknown, with a warning, when the subscription cannot be confirmed', async () => {
    h.getTenantEntitlements.mockResolvedValue([]);
    h.subscription = null;
    h.planCatalog = null;
    wrap();
    expect(await screen.findByText('No entitlements')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Your subscription could not be confirmed');
    expect(screen.getAllByText('\u2014')).toHaveLength(2);
    expect(screen.queryByText(/free/i)).toBeNull();
  });

  it('shows a retryable error instead of plan facts when the entitlements read fails', async () => {
    h.getTenantEntitlements.mockRejectedValue(new Error('offline'));
    wrap();
    const err = await screen.findByRole('button', { name: 'Failed to load entitlements' });
    expect(screen.queryByText('No entitlements')).toBeNull();
    expect(h.getTenantEntitlements).toHaveBeenCalledTimes(1);
    fireEvent.click(err);
    await waitFor(() => expect(h.getTenantEntitlements).toHaveBeenCalledTimes(2));
  });
});
