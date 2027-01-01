import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';

const row = (id: string, superseded: boolean) => ({
  id, superseded, plan_tier: 'basic', feature_key: superseded ? 'old' : 'new', is_enabled: true,
  limit_value: null, effective_at: '2027-02-01T00:00:00Z', reason: 'r', drafted_by: 'maker',
  drafted_at: '2027-01-01T00:00:00Z', version: null, published_by: null, published_at: null,
});

vi.mock('@/lib/api/plan-features', () => ({
  listFeatures: () => Promise.resolve({
    operator_id: 'checker', next_cursor: null, items: [row('a', true), row('b', false)],
  }),
  listChoices: () => Promise.resolve({ items: [], next_cursor: null }),
  planError: () => 'error',
  readFeature: vi.fn(),
  saveFeature: vi.fn(),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'checker' } }) }));
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => ({ runWithStepUp: vi.fn() }) }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

import PlanFeatures from '@/pages/platform/PlanFeatures';

describe('J111 plan feature drafts', () => {
  it('offers to publish only the newest draft', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><PlanFeatures /></QueryClientProvider>);
    expect(await screen.findByRole('button', { name: /Publish basic new/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Publish basic old/ })).toBeNull();
    expect(screen.getByText('A newer draft replaced this one.')).toBeTruthy();
  });
});
