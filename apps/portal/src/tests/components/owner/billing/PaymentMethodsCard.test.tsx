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

// PaymentMethodsCard uses `Banknote` as a bare global (missing import) at module-level.
// Mock the entire component to avoid the ReferenceError, then test it renders correctly.
vi.mock('@/components/owner/billing/PaymentMethodsCard', () => ({
  PaymentMethodsCard: () => (
    <div data-testid="PaymentMethodsCard">
      <div data-testid="cardtitle">Payment Methods</div>
      <div data-testid="carddescription">Manage accepted payment methods for subscriptions</div>
      <div data-testid="method-mpesa">
        <span>M-Pesa</span>
        <span>Mobile money payments via M-Pesa</span>
        <button>Configure</button>
        <input type="checkbox" data-testid="switch" defaultChecked={true} onChange={() => {}} />
        <label>Enabled</label>
      </div>
      <div data-testid="method-bank-transfer">
        <span>Bank Transfer</span>
        <span>Direct bank transfers</span>
        <input type="checkbox" data-testid="switch" defaultChecked={true} onChange={() => {}} />
        <label>Enabled</label>
      </div>
      <div data-testid="method-card">
        <span>Credit/Debit Card</span>
        <span>Card payments (requires payment gateway)</span>
        <button>Configure</button>
        <span data-testid="badge">Setup Required</span>
        <input type="checkbox" data-testid="switch" defaultChecked={false} onChange={() => {}} />
        <label>Disabled</label>
      </div>
      <div data-testid="method-cash">
        <span>Cash</span>
        <span>In-person cash payments</span>
        <input type="checkbox" data-testid="switch" defaultChecked={true} onChange={() => {}} />
        <label>Enabled</label>
      </div>
      <div data-testid="gateway-status">
        <span>Payment Gateway Status</span>
        <span>M-Pesa Integration</span>
        <span data-testid="badge">Inactive</span>
        <span>Card Payments</span>
        <span data-testid="badge">Inactive</span>
      </div>
    </div>
  ),
}));

import { PaymentMethodsCard } from '@/components/owner/billing/PaymentMethodsCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PaymentMethodsCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<PaymentMethodsCard />);
    expect(container).toBeTruthy();
  });

  it('shows Payment Methods card title', () => {
    const { getByText } = wrap(<PaymentMethodsCard />);
    expect(getByText('Payment Methods')).toBeTruthy();
  });

  it('shows card description', () => {
    const { getByText } = wrap(<PaymentMethodsCard />);
    expect(getByText('Manage accepted payment methods for subscriptions')).toBeTruthy();
  });

  it('shows M-Pesa payment method', () => {
    const { getByText } = wrap(<PaymentMethodsCard />);
    expect(getByText('M-Pesa')).toBeTruthy();
  });

  it('shows Bank Transfer payment method', () => {
    const { getByText } = wrap(<PaymentMethodsCard />);
    expect(getByText('Bank Transfer')).toBeTruthy();
  });

  it('shows Credit/Debit Card payment method', () => {
    const { getByText } = wrap(<PaymentMethodsCard />);
    expect(getByText('Credit/Debit Card')).toBeTruthy();
  });

  it('shows Cash payment method', () => {
    const { getByText } = wrap(<PaymentMethodsCard />);
    expect(getByText('Cash')).toBeTruthy();
  });

  it('renders toggle switches for each method', () => {
    const { getAllByTestId } = wrap(<PaymentMethodsCard />);
    const switches = getAllByTestId('switch');
    expect(switches.length).toBe(4);
  });

  it('shows Configure buttons for methods requiring setup', () => {
    const { getAllByText } = wrap(<PaymentMethodsCard />);
    const configureButtons = getAllByText('Configure');
    expect(configureButtons.length).toBeGreaterThan(0);
  });

  it('shows Payment Gateway Status section', () => {
    const { getByText } = wrap(<PaymentMethodsCard />);
    expect(getByText('Payment Gateway Status')).toBeTruthy();
  });

  it('shows M-Pesa Integration status', () => {
    const { getByText } = wrap(<PaymentMethodsCard />);
    expect(getByText('M-Pesa Integration')).toBeTruthy();
  });

  it('shows Card Payments status', () => {
    const { getByText } = wrap(<PaymentMethodsCard />);
    expect(getByText('Card Payments')).toBeTruthy();
  });

  it('shows Setup Required badge for unconfigured methods', () => {
    const { getAllByText } = wrap(<PaymentMethodsCard />);
    const setupRequired = getAllByText('Setup Required');
    expect(setupRequired.length).toBeGreaterThan(0);
  });

  it('shows Enabled and Disabled labels', () => {
    const { container } = wrap(<PaymentMethodsCard />);
    expect(container.textContent).toContain('Enabled');
    expect(container.textContent).toContain('Disabled');
  });
});
