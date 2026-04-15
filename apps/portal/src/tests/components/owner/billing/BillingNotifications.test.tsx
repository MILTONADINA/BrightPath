import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('date-fns', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  return { ...mod };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

import { BillingNotifications } from '@/components/owner/billing/BillingNotifications';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('BillingNotifications', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<BillingNotifications />);
    expect(container).toBeTruthy();
  });

  it('renders with empty notifications array', () => {
    const { container } = wrap(<BillingNotifications notifications={[]} />);
    expect(container).toBeTruthy();
  });

  it('displays the card title', () => {
    const { getByText } = wrap(<BillingNotifications />);
    expect(getByText('Billing Notifications')).toBeTruthy();
  });

  it('displays mock notifications by default', () => {
    const { getByText } = wrap(<BillingNotifications />);
    expect(getByText('3 invoices are overdue')).toBeTruthy();
    expect(getByText('Upcoming invoice generation')).toBeTruthy();
    expect(getByText('Payment received')).toBeTruthy();
  });

  it('shows priority badges for notifications', () => {
    const { getAllByTestId } = wrap(<BillingNotifications />);
    const badges = getAllByTestId('badge');
    expect(badges.length).toBeGreaterThan(0);
  });

  it('renders Email All button', () => {
    const { getByText } = wrap(<BillingNotifications />);
    expect(getByText('Email All')).toBeTruthy();
  });

  it('shows high priority badge for overdue notification', () => {
    const { getByText } = wrap(<BillingNotifications />);
    expect(getByText('High')).toBeTruthy();
  });

  it('shows medium and low priority badges', () => {
    const { getByText } = wrap(<BillingNotifications />);
    expect(getByText('Medium')).toBeTruthy();
    expect(getByText('Low')).toBeTruthy();
  });

  it('renders View buttons for each notification', () => {
    const { getAllByText } = wrap(<BillingNotifications />);
    const viewButtons = getAllByText('View');
    expect(viewButtons.length).toBe(3);
  });
});
