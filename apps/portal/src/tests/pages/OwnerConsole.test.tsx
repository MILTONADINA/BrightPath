import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ReactNode } from 'react';

// Every tab body is a separately tested component; identifiable stubs prove
// which body the console shows for each tab.
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <main aria-label="dashboard layout">{children}</main>,
}));
vi.mock('@/components/owner/OwnerQuickStats', () => ({ OwnerQuickStats: () => <p>body: quick stats</p> }));
vi.mock('@/components/owner/OrganizationsTab', () => ({ OrganizationsTab: () => <p>body: organizations</p> }));
vi.mock('@/components/owner/PlanTemplatesTab', () => ({ PlanTemplatesTab: () => <p>body: plan templates</p> }));
vi.mock('@/components/owner/BillingTab', () => ({ BillingTab: () => <p>body: billing</p> }));
vi.mock('@/components/owner/SubscriptionBillingTab', () => ({ SubscriptionBillingTab: () => <p>body: subscriptions</p> }));
vi.mock('@/components/owner/UsageTab', () => ({ UsageTab: () => <p>body: usage</p> }));
vi.mock('@/components/owner/billing/UsageOverageManager', () => ({ UsageOverageManager: () => <p>body: overage manager</p> }));
vi.mock('@/components/owner/RequestsTab', () => ({ RequestsTab: () => <p>body: requests</p> }));

import OwnerConsole from '@/pages/OwnerConsole';

const BODIES = [
  'body: organizations',
  'body: plan templates',
  'body: billing',
  'body: subscriptions',
  'body: usage',
  'body: overage manager',
  'body: requests',
];

function expectOnlyBodies(visible: string[]) {
  for (const b of BODIES) {
    if (visible.includes(b)) expect(screen.getByText(b)).toBeInTheDocument();
    else expect(screen.queryByText(b)).toBeNull();
  }
}

const tabs = () => screen.getAllByRole('tab');

describe('OwnerConsole', () => {
  it('shows the owner heading, the organization-scope notice and quick stats inside the dashboard layout', () => {
    render(<OwnerConsole />);
    const layout = screen.getByRole('main', { name: 'dashboard layout' });
    expect(layout).toContainElement(screen.getByRole('heading', { level: 1, name: 'Organization Owner Console' }));
    expect(screen.getByText('Organization Owner Access')).toBeInTheDocument();
    expect(screen.getByText(/You do not have direct access\s+to school-specific operations/)).toBeInTheDocument();
    expect(screen.getByText('body: quick stats')).toBeInTheDocument();
  });

  it('offers six tabs in order and opens on Organizations', () => {
    render(<OwnerConsole />);
    expect(tabs()).toHaveLength(6);
    const labels = ['Organizations', 'Plans', 'Billing', 'Subscriptions', 'Usage', 'Requests'];
    tabs().forEach((tab, i) => expect(tab).toHaveTextContent(labels[i]));
    expect(tabs()[0]).toHaveAttribute('aria-selected', 'true');
    expectOnlyBodies(['body: organizations']);
  });

  it.each([
    [1, ['body: plan templates']],
    [2, ['body: billing']],
    [3, ['body: subscriptions']],
    [4, ['body: usage', 'body: overage manager']],
    [5, ['body: requests']],
  ])('selecting tab %i shows only its body', (index, bodies) => {
    render(<OwnerConsole />);
    fireEvent.click(tabs()[index]);
    expect(tabs()[index]).toHaveAttribute('aria-selected', 'true');
    expect(tabs()[0]).toHaveAttribute('aria-selected', 'false');
    expectOnlyBodies(bodies);
  });
});
