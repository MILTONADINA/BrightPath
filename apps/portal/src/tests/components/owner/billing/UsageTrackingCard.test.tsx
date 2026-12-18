import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { PlanInstance } from '@/types/common';

import { UsageTrackingCard } from '@/components/owner/billing/UsageTrackingCard';

const plan: PlanInstance = {
  id: 'pi-1',
  tenant_id: 't1',
  organization_id: 'org-1',
  template_id: 'tpl-1',
  template_snapshot: {},
  status: 'active',
  effective_date: '2026-01-01',
  end_date: null,
  cadence: 'monthly',
  monthly_price: '1000.00',
  annual_price: '10000.00',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

function rowText(name: string): string {
  const label = screen.getByText(name);
  const row = label.parentElement?.parentElement;
  if (!row) throw new Error(`row for ${name} not found`);
  return row.textContent ?? '';
}

describe('UsageTrackingCard', () => {
  it('shows each metric with current / limit, unit and its limit status', () => {
    render(<UsageTrackingCard planInstance={plan} />);
    expect(screen.getByText('Usage Tracking')).toBeInTheDocument();
    expect(rowText('Active Users')).toContain('145 / 200 users');
    expect(rowText('Active Users')).toContain('Within limit');
    expect(rowText('Database Storage')).toContain('7.8 / 10 GB');
    expect(rowText('Database Storage')).toContain('Within limit');
    expect(rowText('API Calls')).toContain('45,200 / 50,000 calls');
    expect(rowText('API Calls')).toContain('Near limit');
    expect(rowText('File Storage')).toContain('3.2 / 5 GB');
    expect(rowText('File Storage')).toContain('Within limit');
  });

  it('renders one named progress bar per metric at the usage percentage and no overage warning', () => {
    render(<UsageTrackingCard planInstance={plan} />);
    const bars = screen.getAllByRole('progressbar', { name: 'Progress' });
    expect(bars.map((b) => b.getAttribute('aria-valuenow'))).toEqual(['73', '78', '90', '64']);
    expect(screen.queryByText(/Overage charges may apply/)).toBeNull();
  });

  it('shows the same fixed figures with or without a plan instance (data is not derived from the plan)', () => {
    const { unmount } = render(<UsageTrackingCard />);
    const without = document.body.textContent;
    unmount();
    render(<UsageTrackingCard planInstance={plan} />);
    expect(document.body.textContent).toBe(without);
    expect(screen.getByText('Dec 1 - Dec 31, 2024')).toBeInTheDocument();
    expect(screen.getByText('Currency unavailable for these mock estimates.')).toBeInTheDocument();
  });
});
