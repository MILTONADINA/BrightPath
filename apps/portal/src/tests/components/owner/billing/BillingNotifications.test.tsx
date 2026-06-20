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
import type { BillingNotification } from '@/types/common';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sample: BillingNotification[] = [
  { id: 'overdue', type: 'overdue', title: '3 invoices overdue', message: 'KES 9,000 outstanding', timestamp: new Date('2026-06-01T10:00:00Z'), priority: 'high' },
  { id: 'payment-1', type: 'payment', title: 'Payment received', message: 'KES 5,000 received from Tenant A', timestamp: new Date('2026-06-02T10:00:00Z'), priority: 'low' },
];

describe('BillingNotifications', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<BillingNotifications />);
    expect(container).toBeTruthy();
  });

  it('displays the card title', () => {
    const { getByText } = wrap(<BillingNotifications />);
    expect(getByText('Billing Notifications')).toBeTruthy();
  });

  it('shows the empty state when no notifications are provided', () => {
    const { getByText } = wrap(<BillingNotifications notifications={[]} />);
    expect(getByText('No notifications')).toBeTruthy();
  });

  it('defaults to the empty state (no fabricated figures)', () => {
    const { getByText, queryByText } = wrap(<BillingNotifications />);
    expect(getByText('No notifications')).toBeTruthy();
    expect(queryByText('KES 15,000 received from Tenant A')).toBeNull();
    expect(queryByText('5 invoices will be generated tomorrow')).toBeNull();
  });

  it('renders notifications passed via props', () => {
    const { getByText } = wrap(<BillingNotifications notifications={sample} />);
    expect(getByText('3 invoices overdue')).toBeTruthy();
    expect(getByText('KES 9,000 outstanding')).toBeTruthy();
    expect(getByText('KES 5,000 received from Tenant A')).toBeTruthy();
  });

  it('shows priority badges driven by the provided notifications', () => {
    const { getByText } = wrap(<BillingNotifications notifications={sample} />);
    expect(getByText('High')).toBeTruthy();
    expect(getByText('Low')).toBeTruthy();
  });

  it('renders a View button per provided notification', () => {
    const { getAllByText } = wrap(<BillingNotifications notifications={sample} />);
    expect(getAllByText('View').length).toBe(2);
  });

  it('renders Email All button', () => {
    const { getByText } = wrap(<BillingNotifications />);
    expect(getByText('Email All')).toBeTruthy();
  });
});
