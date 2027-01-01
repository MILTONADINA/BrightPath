import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';

type Plan = {
  id: string;
  name: string;
  description?: string;
  price_monthly?: string;
  price_annually?: string;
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
  max_users: 50,
};
const legacy: Plan = { id: 'plan-legacy', name: 'Legacy' };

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

  it('lists each plan with description, USD prices, user cap and no status', () => {
    hook.plans = [basic, legacy];
    render(<SubscriptionPlansManager />);
    const basicRow = screen.getByText('Basic').closest('tr');
    const legacyRow = screen.getByText('Legacy').closest('tr');
    if (!basicRow || !legacyRow) throw new Error('rows missing');
    expect(within(basicRow).getByText('Small schools')).toBeInTheDocument();
    expect(within(basicRow).getByText('$ 29.5')).toBeInTheDocument();
    expect(within(basicRow).getByText('$ 1,290')).toBeInTheDocument();
    expect(within(basicRow).getByText('50')).toBeInTheDocument();
    expect(within(legacyRow).getByText('-')).toBeInTheDocument();
    expect(within(legacyRow).getAllByText('$ 0')).toHaveLength(2);
    expect(within(legacyRow).queryByText('∞')).toBeNull();
  });

  // GET /finance/subscription-plans lists only active plans and returns no is_active.
  it('never calls a listed plan inactive', () => {
    hook.plans = [basic, legacy];
    render(<SubscriptionPlansManager />);
    expect(within(statCard('Total Plans')).getByText('2')).toBeInTheDocument();
    expect(screen.queryByText('Inactive')).toBeNull();
    expect(screen.queryByText('Status')).toBeNull();
    expect(screen.getByText('2 subscription plans')).toBeInTheDocument();
  });
});

describe('SubscriptionPlansManager user cap', () => {
  it('claims no cap, and no unlimited cap, where the server returns none', () => {
    hook.plans = [{ id: 'p1', name: 'Open' }, { id: 'p2', name: 'Small', max_users: 50 }];
    render(<SubscriptionPlansManager />);
    const cell = (name: string) =>
      within(screen.getByRole('row', { name: new RegExp(name) })).getAllByRole('cell')[4];
    expect(cell('Small')).toHaveTextContent('50');
    expect(cell('Open')).toHaveTextContent(/^-$/);
    expect(screen.queryByText('∞')).toBeNull();
  });
});
