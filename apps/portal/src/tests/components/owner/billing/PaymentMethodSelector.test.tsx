import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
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

const cardSx = vi.hoisted(() => ({ calls: [] as Array<Record<string, unknown>> }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, onClick, sx, ...props }: {
    children: React.ReactNode;
    onClick: () => void;
    sx: Record<string, unknown>;
    role?: string;
    tabIndex?: number;
    onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
  }) => {
    cardSx.calls.push(sx);
    return <div data-testid="card" onClick={onClick} {...props}>{children}</div>;
  },
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
}));

import { PaymentMethodSelector } from '@/components/owner/billing/PaymentMethodSelector';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PaymentMethodSelector', () => {
  it('exposes each method as a keyboard-focusable button that selects on Enter and Space', () => {
    const onSelect = vi.fn();
    const { getAllByRole } = wrap(<PaymentMethodSelector onSelect={onSelect} />);
    const buttons = getAllByRole('button');
    expect(buttons).toHaveLength(6);
    buttons.forEach((b) => expect(b).toHaveAttribute('tabindex', '0'));
    fireEvent.keyDown(buttons[1], { key: 'Enter' });
    fireEvent.keyDown(buttons[5], { key: ' ' });
    fireEvent.keyDown(buttons[3], { key: 'a' });
    expect(onSelect.mock.calls).toEqual([['airtel_money'], ['cash']]);
  });

  it('renders all 6 payment method cards', () => {
    const { getAllByTestId } = wrap(<PaymentMethodSelector onSelect={vi.fn()} />);
    const cards = getAllByTestId('card');
    expect(cards.length).toBe(6);
  });

  it('shows M-Pesa payment method', () => {
    const { getByText } = wrap(<PaymentMethodSelector onSelect={vi.fn()} />);
    expect(getByText('M-Pesa')).toBeTruthy();
  });

  it('shows Airtel Money payment method', () => {
    const { getByText } = wrap(<PaymentMethodSelector onSelect={vi.fn()} />);
    expect(getByText('Airtel Money')).toBeTruthy();
  });

  it('shows MTN Mobile Money payment method', () => {
    const { getByText } = wrap(<PaymentMethodSelector onSelect={vi.fn()} />);
    expect(getByText('MTN Mobile Money')).toBeTruthy();
  });

  it('shows Bank Transfer payment method', () => {
    const { getByText } = wrap(<PaymentMethodSelector onSelect={vi.fn()} />);
    expect(getByText('Bank Transfer')).toBeTruthy();
  });

  it('shows Card Payment method', () => {
    const { getByText } = wrap(<PaymentMethodSelector onSelect={vi.fn()} />);
    expect(getByText('Card Payment')).toBeTruthy();
  });

  it('shows Cash payment method', () => {
    const { getByText } = wrap(<PaymentMethodSelector onSelect={vi.fn()} />);
    expect(getByText('Cash')).toBeTruthy();
  });

  it('calls onSelect when a card is clicked', () => {
    const onSelect = vi.fn();
    const { getAllByTestId } = wrap(<PaymentMethodSelector onSelect={onSelect} />);
    const cards = getAllByTestId('card');
    fireEvent.click(cards[0]);
    expect(onSelect).toHaveBeenCalledWith('mpesa');
  });

  it('outlines only the card of the selectedMethod', () => {
    cardSx.calls = [];
    wrap(<PaymentMethodSelector onSelect={vi.fn()} selectedMethod="mtn_momo" />);
    expect(cardSx.calls.map((sx) => sx.outline)).toEqual([
      'none', 'none', '2px solid', 'none', 'none', 'none',
    ]);
    expect(cardSx.calls[2].borderColor).toBe('primary.main');
    expect(cardSx.calls[0].borderColor).toBeUndefined();
  });

  it('shows payment method descriptions', () => {
    const { getByText } = wrap(<PaymentMethodSelector onSelect={vi.fn()} />);
    expect(getByText('Pay with M-Pesa mobile money')).toBeTruthy();
    expect(getByText('Direct bank transfer')).toBeTruthy();
  });
});
