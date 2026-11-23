import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/integrations/supabase/types', () => ({ Database: {} }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

import { BillingHistory } from '@/components/platform/BillingHistory';
import type { SubscriptionAddon } from '@/lib/api/financial/subscription-management';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

// Real GET /finance/subscription-addons shape: price is an exact decimal
// string, addon_type mirrors the stored unit_type, and currency is null when
// the catalog has no currency (FR-009, finance-subscription-catalog.service).
const mockAddons: SubscriptionAddon[] = [
  {
    id: 'addon-1',
    name: 'Extra Storage',
    addon_type: 'capacity',
    description: 'Additional cloud storage',
    currency: null,
    price: '2000.00',
    billing_cycle: 'monthly',
  },
  {
    id: 'addon-2',
    name: 'Priority Support',
    addon_type: 'support',
    description: 'Priority customer support',
    currency: 'KES',
    price: '3500.00',
    billing_cycle: 'monthly',
  },
];

describe('BillingHistory', () => {
  it('renders the card', () => {
    wrap(<BillingHistory addons={[]} onCreateAddon={vi.fn()} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Add-ons title', () => {
    wrap(<BillingHistory addons={[]} onCreateAddon={vi.fn()} />);
    expect(screen.getByText('Add-ons')).toBeTruthy();
  });

  it('shows description', () => {
    wrap(<BillingHistory addons={[]} onCreateAddon={vi.fn()} />);
    expect(screen.getByText(/Manage optional add-ons/)).toBeTruthy();
  });

  it('renders Create Add-on button', () => {
    wrap(<BillingHistory addons={[]} onCreateAddon={vi.fn()} />);
    expect(screen.getByText('Create Add-on')).toBeTruthy();
  });

  it('calls onCreateAddon when button clicked', () => {
    const onCreateAddon = vi.fn();
    wrap(<BillingHistory addons={[]} onCreateAddon={onCreateAddon} />);
    screen.getByText('Create Add-on').click();
    expect(onCreateAddon).toHaveBeenCalled();
  });

  it('shows empty state message when no addons', () => {
    wrap(<BillingHistory addons={[]} onCreateAddon={vi.fn()} />);
    expect(screen.getByText(/No add-ons yet/)).toBeTruthy();
  });

  it('shows empty state when addons is undefined', () => {
    wrap(<BillingHistory addons={undefined} onCreateAddon={vi.fn()} />);
    expect(screen.getByText(/No add-ons yet/)).toBeTruthy();
  });

  it('renders addon names', () => {
    wrap(<BillingHistory addons={mockAddons} onCreateAddon={vi.fn()} />);
    expect(screen.getByText('Extra Storage')).toBeTruthy();
    expect(screen.getByText('Priority Support')).toBeTruthy();
  });

  it('renders addon types as badges', () => {
    wrap(<BillingHistory addons={mockAddons} onCreateAddon={vi.fn()} />);
    expect(screen.getByText('capacity')).toBeTruthy();
    expect(screen.getByText('support')).toBeTruthy();
  });

  it('renders addon descriptions', () => {
    wrap(<BillingHistory addons={mockAddons} onCreateAddon={vi.fn()} />);
    expect(screen.getByText('Additional cloud storage')).toBeTruthy();
  });

  it('renders pricing information with the row currency', () => {
    wrap(<BillingHistory addons={mockAddons} onCreateAddon={vi.fn()} />);
    expect(screen.getByText('3500.00/monthly KES')).toBeTruthy();
  });

  it('renders an unavailable currency instead of inventing one (FR-009)', () => {
    wrap(<BillingHistory addons={[mockAddons[0]]} onCreateAddon={vi.fn()} />);
    expect(screen.getByText('2000.00/monthly (currency unavailable)')).toBeTruthy();
  });

  it('shows the addon_type the API maps from unit_type', () => {
    wrap(<BillingHistory addons={mockAddons} onCreateAddon={vi.fn()} />);
    expect(screen.getAllByTestId('badge').map((badge) => badge.textContent)).toEqual(['capacity', 'support']);
  });

  it('shows no unit label, because the addon payload carries no unit', () => {
    wrap(<BillingHistory addons={[mockAddons[1]]} onCreateAddon={vi.fn()} />);
    expect(screen.getByTestId('badge').textContent).toBe('support');
    expect(screen.queryByText('Unit:')).toBeNull();
  });

  it('renders correct number of addon cards', () => {
    wrap(<BillingHistory addons={mockAddons} onCreateAddon={vi.fn()} />);
    const cards = screen.getAllByTestId('card');
    // outer card + 2 addon cards = 3
    expect(cards.length).toBeGreaterThanOrEqual(3);
  });
});
