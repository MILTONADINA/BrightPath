import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <main data-testid="dashboard-layout">{children}</main>,
}));

vi.mock('@/components/parents/SubscriptionBillingView', () => ({
  SubscriptionBillingView: () => <section data-testid="billing-view">billing view</section>,
}));

import ParentSubscriptionBilling from '@/pages/ParentSubscriptionBilling';

describe('ParentSubscriptionBilling', () => {
  it('renders a level-1 "Subscription Billing" heading and description inside the dashboard layout', () => {
    render(<ParentSubscriptionBilling />);
    const layout = screen.getByTestId('dashboard-layout');
    expect(within(layout).getByRole('heading', { level: 1, name: 'Subscription Billing' })).toBeInTheDocument();
    expect(within(layout).getByText("View and manage your school's subscription invoices")).toBeInTheDocument();
  });

  it('delegates the invoice list to exactly one SubscriptionBillingView within the layout', () => {
    render(<ParentSubscriptionBilling />);
    const layout = screen.getByTestId('dashboard-layout');
    expect(within(layout).getAllByTestId('billing-view')).toHaveLength(1);
  });
});
