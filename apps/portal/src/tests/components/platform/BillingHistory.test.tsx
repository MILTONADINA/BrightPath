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

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockAddons = [
  {
    id: 'addon-1',
    name: 'Extra Storage',
    addon_type: 'capacity',
    description: 'Additional cloud storage',
    currency: 'KES',
    base_price: 2000,
    billing_cycle: 'monthly',
    unit: 'GB',
  },
  {
    id: 'addon-2',
    name: 'Priority Support',
    addon_type: 'support',
    description: 'Priority customer support',
    currency: 'KES',
    base_price: 3500,
    billing_cycle: 'monthly',
    unit: null,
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
    wrap(<BillingHistory addons={mockAddons as any} onCreateAddon={vi.fn()} />);
    expect(screen.getByText('Extra Storage')).toBeTruthy();
    expect(screen.getByText('Priority Support')).toBeTruthy();
  });

  it('renders addon types as badges', () => {
    wrap(<BillingHistory addons={mockAddons as any} onCreateAddon={vi.fn()} />);
    expect(screen.getByText('capacity')).toBeTruthy();
    expect(screen.getByText('support')).toBeTruthy();
  });

  it('renders addon descriptions', () => {
    wrap(<BillingHistory addons={mockAddons as any} onCreateAddon={vi.fn()} />);
    expect(screen.getByText('Additional cloud storage')).toBeTruthy();
  });

  it('renders pricing information', () => {
    wrap(<BillingHistory addons={mockAddons as any} onCreateAddon={vi.fn()} />);
    expect(screen.getByText('KES 2000/monthly')).toBeTruthy();
  });

  it('renders unit when present', () => {
    wrap(<BillingHistory addons={mockAddons as any} onCreateAddon={vi.fn()} />);
    expect(screen.getByText('GB')).toBeTruthy();
  });

  it('does not render unit label when unit is null', () => {
    wrap(<BillingHistory addons={[mockAddons[1]] as any} onCreateAddon={vi.fn()} />);
    expect(screen.queryByText('Unit:')).toBeNull();
  });

  it('renders correct number of addon cards', () => {
    wrap(<BillingHistory addons={mockAddons as any} onCreateAddon={vi.fn()} />);
    const cards = screen.getAllByTestId('card');
    // outer card + 2 addon cards = 3
    expect(cards.length).toBeGreaterThanOrEqual(3);
  });
});
