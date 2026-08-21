import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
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

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scrollarea" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

import { BillingHistoryCard } from '@/components/owner/billing/BillingHistoryCard';
import { BillingHistoryItem } from '@/types/common';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockHistory: BillingHistoryItem[] = [
  {
    id: 'h1',
    tenant_id: 't1',
    organization_id: 'o1',
    entity_type: 'invoice',
    entity_id: 'inv1',
    event_type: 'invoice_generated',
    description: 'Invoice generated for tenant',
    metadata: { amount: 5000 },
    created_at: '2024-01-15T10:00:00Z',
  },
  {
    id: 'h2',
    tenant_id: 't1',
    organization_id: 'o1',
    entity_type: 'payment',
    entity_id: 'pay1',
    event_type: 'payment_received',
    description: 'Payment received',
    metadata: null,
    created_at: '2024-01-16T12:00:00Z',
  },
];

describe('BillingHistoryCard', () => {
  it('renders without crashing with empty history', () => {
    const { container } = wrap(<BillingHistoryCard history={[]} />);
    expect(container).toBeTruthy();
  });

  it('shows empty state when no history provided', () => {
    const { getByText } = wrap(<BillingHistoryCard history={[]} />);
    expect(getByText('No billing activity found')).toBeTruthy();
  });

  it('renders history items when provided', () => {
    const { getByText } = wrap(<BillingHistoryCard history={mockHistory} />);
    expect(getByText('Invoice generated for tenant')).toBeTruthy();
    expect(getByText('Payment received')).toBeTruthy();
  });

  it('displays the card title', () => {
    const { getByText } = wrap(<BillingHistoryCard history={[]} />);
    expect(getByText('Billing Activity')).toBeTruthy();
  });

  it('renders event badges for history items', () => {
    const { getAllByTestId } = wrap(<BillingHistoryCard history={mockHistory} />);
    const badges = getAllByTestId('badge');
    expect(badges.length).toBeGreaterThan(0);
  });

  it('renders metadata when present and is an object', () => {
    const { container } = wrap(<BillingHistoryCard history={mockHistory} />);
    expect(container.innerHTML).toContain('amount');
  });

  it('handles invoice_paid event type', () => {
    const paidHistory: BillingHistoryItem[] = [{
      id: 'h3',
      tenant_id: 't1',
      organization_id: 'o1',
      entity_type: 'invoice',
      entity_id: 'inv2',
      event_type: 'invoice_paid',
      description: 'Invoice paid',
      metadata: null,
      created_at: '2024-01-17T09:00:00Z',
    }];
    const { getByText } = wrap(<BillingHistoryCard history={paidHistory} />);
    expect(getByText('Invoice paid')).toBeTruthy();
  });

  it('handles invoice_overdue event type', () => {
    const overdueHistory: BillingHistoryItem[] = [{
      id: 'h4',
      tenant_id: 't1',
      organization_id: 'o1',
      entity_type: 'invoice',
      entity_id: 'inv3',
      event_type: 'invoice_overdue',
      description: 'Invoice overdue',
      metadata: null,
      created_at: '2024-01-18T09:00:00Z',
    }];
    const { getByText } = wrap(<BillingHistoryCard history={overdueHistory} />);
    expect(getByText('Invoice overdue')).toBeTruthy();
  });
});
