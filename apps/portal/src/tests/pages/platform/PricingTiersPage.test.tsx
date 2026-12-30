import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';

type Tier = {
  id: string;
  name: string;
  display_name: string;
  price_monthly: string;
  price_annual?: string;
  currency: string;
  max_students?: number;
  features?: string[];
};

const hook = vi.hoisted(() => ({
  tiers: undefined as Tier[] | undefined,
  isLoading: false,
  error: null as Error | null,
}));

vi.mock('@/hooks/usePricingTiers', () => ({
  usePricingTiers: () => ({ data: hook.tiers, isLoading: hook.isLoading, error: hook.error }),
}));

import PricingTiersPage from '@/pages/platform/PricingTiersPage';

const starter: Tier = {
  id: 't-starter',
  name: 'starter',
  display_name: 'Starter',
  price_monthly: '10.00',
  price_annual: '0.00',
  currency: 'USD',
  max_students: 200,
  features: ['Attendance', 'Grades'],
};
const premium: Tier = {
  id: 't-premium',
  name: 'premium',
  display_name: 'Premium',
  price_monthly: '1500.00',
  price_annual: '15000.00',
  currency: 'KES',
  features: ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'],
};

const tierCard = (displayName: string) => {
  const card = screen
    .getAllByText(displayName)
    .map((el) => el.closest('.MuiPaper-root'))
    .find((el) => el?.textContent?.includes('/month'));
  if (!(card instanceof HTMLElement)) throw new Error(`no card for ${displayName}`);
  return card;
};
const statCard = (title: string) => {
  const card = screen.getByText(title).closest('.MuiPaper-root');
  if (!(card instanceof HTMLElement)) throw new Error(`no card for ${title}`);
  return card;
};

beforeEach(() => {
  hook.tiers = undefined;
  hook.isLoading = false;
  hook.error = null;
});

describe('PricingTiersPage', () => {
  it('shows only a progress indicator while tiers load', () => {
    hook.isLoading = true;
    render(<PricingTiersPage />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Pricing Tiers' })).toBeNull();
  });

  it('shows the failure state, never the empty message, when the tier read fails', () => {
    hook.error = new Error('tiers read failed');
    render(<PricingTiersPage />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No pricing tiers configured')).toBeNull();
  });

  it('shows the empty message and dash summaries when no tiers are configured', () => {
    hook.tiers = [];
    render(<PricingTiersPage />);
    expect(screen.getByRole('heading', { name: 'Pricing Tiers' })).toBeInTheDocument();
    expect(screen.getByText('No pricing tiers configured')).toBeInTheDocument();
    expect(within(statCard('Total Plans')).getByText('0')).toBeInTheDocument();
    expect(within(statCard('Lowest')).getByText('-')).toBeInTheDocument();
    expect(within(statCard('Premium')).getByText('-')).toBeInTheDocument();
  });

  it('summarises the count, the lowest and the premium monthly price in each tier currency', () => {
    hook.tiers = [starter, premium];
    render(<PricingTiersPage />);
    expect(within(statCard('Total Plans')).getByText('2')).toBeInTheDocument();
    expect(within(statCard('Lowest')).getByText('$ 10')).toBeInTheDocument();
    const premiumStat = screen
      .getAllByText('Premium')
      .map((el) => el.closest('.MuiPaper-root'))
      .find((el) => el?.textContent?.startsWith('Premium') && !el.textContent.includes('/month'));
    if (!(premiumStat instanceof HTMLElement)) throw new Error('no Premium stat');
    expect(within(premiumStat).getByText(/1,500$/)).toBeInTheDocument();
    expect(screen.queryByText('No pricing tiers configured')).toBeNull();
  });

  it('renders each tier with its name, monthly price, student cap and features', () => {
    hook.tiers = [starter, premium];
    render(<PricingTiersPage />);
    const card = tierCard('Starter');
    expect(within(card).getByText('starter')).toBeInTheDocument();
    expect(within(card).getByText('$ 10')).toBeInTheDocument();
    expect(within(card).getByText('Up to 200 students')).toBeInTheDocument();
    expect(within(card).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Attendance', 'Grades']);
  });

  it('shows an annual price only when it is above zero', () => {
    hook.tiers = [starter, premium];
    render(<PricingTiersPage />);
    expect(within(tierCard('Starter')).queryByText(/\/year/)).toBeNull();
    expect(within(tierCard('Premium')).getByText(/^or .*15,000\/year$/)).toBeInTheDocument();
  });

  it('shows unlimited students without a cap and at most five features', () => {
    hook.tiers = [starter, premium];
    render(<PricingTiersPage />);
    const card = tierCard('Premium');
    expect(within(card).getByText('Unlimited students')).toBeInTheDocument();
    expect(within(card).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['F1', 'F2', 'F3', 'F4', 'F5']);
  });
});
