import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { UsageQuotasStatsCards } from '@/pages/platform/UsageQuotasStatsCards';

const cardFor = (title: string) => {
  const card = screen.getByText(title).closest('.MuiPaper-root');
  if (!(card instanceof HTMLElement)) throw new Error(`no card for ${title}`);
  return card;
};

describe('UsageQuotasStatsCards', () => {
  it('shows total tenants, tenants near limit with the >80% caption, and plan tier count', () => {
    render(<UsageQuotasStatsCards totalTenants={120} tenantsNearLimit={9} planTiersCount={4} />);
    expect(within(cardFor('Total Tenants')).getByText('120')).toBeInTheDocument();
    const near = cardFor('Near Limit');
    expect(within(near).getByText('9')).toBeInTheDocument();
    expect(within(near).getByText('>80% usage')).toBeInTheDocument();
    expect(within(cardFor('Plan Tiers')).getByText('4')).toBeInTheDocument();
  });

  it('renders zero counts as 0, not blank', () => {
    render(<UsageQuotasStatsCards totalTenants={0} tenantsNearLimit={0} planTiersCount={0} />);
    for (const title of ['Total Tenants', 'Near Limit', 'Plan Tiers']) {
      expect(within(cardFor(title)).getByText('0')).toBeInTheDocument();
    }
  });
});
