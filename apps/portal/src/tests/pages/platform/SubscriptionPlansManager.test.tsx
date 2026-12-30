import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';

type Plan = {
  id: string;
  name: string;
  description?: string;
  price_monthly?: string;
  price_annually?: string | null;
  is_active?: boolean;
  max_users?: number;
};

const hook = vi.hoisted(() => ({
  plans: undefined as Plan[] | undefined,
  isLoading: false,
  error: null as Error | null,
  deleteMutate: vi.fn<(id: string) => void>(),
}));

vi.mock('@/hooks/useSubscriptionManagement', () => ({
  useSubscriptionPlans: () => ({ data: hook.plans, isLoading: hook.isLoading, error: hook.error }),
  useDeleteSubscriptionPlan: () => ({ mutate: hook.deleteMutate }),
}));

import SubscriptionPlansManager from '@/pages/platform/SubscriptionPlansManager';

const basic: Plan = {
  id: 'plan-basic',
  name: 'Basic',
  description: 'Small schools',
  price_monthly: '29.50',
  price_annually: '1290.00',
  is_active: true,
  max_users: 50,
};
const legacy: Plan = { id: 'plan-legacy', name: 'Legacy', is_active: false };

// A stat card is the Paper whose text starts with its title (the table badges reuse the words).
const statCard = (title: string) => {
  const card = screen
    .getAllByText(title)
    .map((el) => el.closest('.MuiPaper-root'))
    .find((el) => el?.textContent?.startsWith(title));
  if (!(card instanceof HTMLElement)) throw new Error(`no card for ${title}`);
  return card;
};

beforeEach(() => {
  hook.plans = undefined;
  hook.isLoading = false;
  hook.error = null;
  hook.deleteMutate.mockReset();
});

describe('SubscriptionPlansManager', () => {
  it('shows only a progress indicator while plans load', () => {
    hook.isLoading = true;
    render(<SubscriptionPlansManager />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Subscription Plans' })).toBeNull();
  });

  it('shows the failure state, never an empty catalogue, when the plan read fails', () => {
    hook.error = new Error('plans read failed');
    render(<SubscriptionPlansManager />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.getByText('Please try again or contact support.')).toBeInTheDocument();
    expect(screen.queryByText('No plans')).toBeNull();
  });

  it('shows the empty state and zero counts when no plans exist', () => {
    hook.plans = [];
    render(<SubscriptionPlansManager />);
    expect(screen.getByRole('heading', { name: 'Subscription Plans' })).toBeInTheDocument();
    expect(screen.getByText('No plans')).toBeInTheDocument();
    expect(screen.getByText('0 subscription plans')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('lists each plan with description, USD prices, user cap and status', () => {
    hook.plans = [basic, legacy];
    render(<SubscriptionPlansManager />);
    const basicRow = screen.getByText('Basic').closest('tr');
    const legacyRow = screen.getByText('Legacy').closest('tr');
    if (!basicRow || !legacyRow) throw new Error('rows missing');
    expect(within(basicRow).getByText('Small schools')).toBeInTheDocument();
    expect(within(basicRow).getByText('$ 29.5')).toBeInTheDocument();
    expect(within(basicRow).getByText('$ 1,290')).toBeInTheDocument();
    expect(within(basicRow).getByText('50')).toBeInTheDocument();
    expect(within(basicRow).getByText('Active')).toBeInTheDocument();
    expect(within(legacyRow).getByText('-')).toBeInTheDocument();
    expect(within(legacyRow).getAllByText('Not set')).toHaveLength(2);
    expect(within(legacyRow).getByText('∞')).toBeInTheDocument();
    expect(within(legacyRow).getByText('Inactive')).toBeInTheDocument();
  });

  it('counts total, active and inactive plans', () => {
    hook.plans = [basic, legacy, { ...basic, id: 'plan-pro', name: 'Pro' }];
    render(<SubscriptionPlansManager />);
    expect(within(statCard('Total Plans')).getByText('3')).toBeInTheDocument();
    expect(within(statCard('Active')).getByText('2')).toBeInTheDocument();
    expect(within(statCard('Inactive')).getByText('1')).toBeInTheDocument();
    expect(screen.getByText('3 subscription plans')).toBeInTheDocument();
  });

  it('FR-034-AC-2 shows a price-list row as listed: active, no invented annual price or inactive count', () => {
    // The exact shape GET /finance/subscription-plans returns for a plan with no definition.
    hook.plans = [{ id: 'plan-listed', name: 'Listed', price_monthly: '10.00', price_annually: null }];
    render(<SubscriptionPlansManager />);
    const row = screen.getByText('Listed').closest('tr');
    if (!row) throw new Error('row missing');
    expect(within(row).getByText('Not set')).toBeInTheDocument();
    expect(within(row).queryByText('$ 0')).toBeNull();
    expect(within(row).getByText('Active')).toBeInTheDocument();
    expect(within(statCard('Active')).getByText('1')).toBeInTheDocument();
    expect(screen.queryByText('Inactive')).toBeNull();
  });
});
