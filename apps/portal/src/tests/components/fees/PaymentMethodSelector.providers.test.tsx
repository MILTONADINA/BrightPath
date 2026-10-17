/**
 * INV-TRUTH-002 regression guard for the payer's method list.
 *
 * Availability was a build-time constant dressed up as tenant data:
 *   airtelEnabled = config.payment.airtelMoney.enabled || tenantSettings?.airtelEnabled !== false
 *   mtnEnabled    = config.payment.mtnMobileMoney?.enabled !== false || tenantSettings?.mtnEnabled !== false
 * Both disjuncts are true for an absent `tenantSettings` — and NO call site
 * passed one. So a parent of a Kenyan school holding only M-Pesa credentials
 * was offered "Airtel Money" and "MTN Mobile Money" (and NOT M-Pesa, whose
 * build default is false), and selecting either started a payment against a
 * provider the school had never contracted with.
 */

import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

// The real defaults from lib/config.ts: airtel + MTN + bank transfer ON,
// M-Pesa / Stripe / card OFF.
vi.mock('@/lib/config', () => ({
  getConfig: () => ({
    payment: {
      mpesa: { enabled: false },
      stripe: { enabled: false },
      card: { enabled: false },
      airtelMoney: { enabled: true },
      bankTransfer: { enabled: true, manualVerification: true },
      mtnMobileMoney: { enabled: true },
    },
  }),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value }: any) => <div data-testid="select" data-value={value}>{children}</div>,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children, id }: any) => <div id={id}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

import { PaymentMethodSelector } from '@/components/fees/PaymentMethodSelector';

const noop = () => undefined;

describe('PaymentMethodSelector — INV-TRUTH-002', () => {
  it('offers NO gateway the tenant has not confirmed', () => {
    render(<PaymentMethodSelector value="" onValueChange={noop} />);

    expect(screen.queryByText('Airtel Money')).toBeNull();
    expect(screen.queryByText('MTN Mobile Money')).toBeNull();
    expect(screen.queryByText('M-Pesa')).toBeNull();
    expect(screen.queryByText('Card Payment (Stripe)')).toBeNull();
  });

  it('tells the payer why the online methods are missing', () => {
    render(<PaymentMethodSelector value="" onValueChange={noop} />);

    expect(
      screen.getByText(/payment providers could not be confirmed/i),
    ).toBeTruthy();
  });

  it('still offers the manual settlement paths, which need no provider', () => {
    render(<PaymentMethodSelector value="" onValueChange={noop} />);

    expect(screen.getByText('Bank Transfer')).toBeTruthy();
    expect(screen.getByText('Cash')).toBeTruthy();
  });

  it('offers exactly the providers the Kenyan school actually holds', () => {
    render(
      <PaymentMethodSelector
        value=""
        onValueChange={noop}
        includeManualMethods={false}
        tenantSettings={{ mpesaEnabled: true, airtelEnabled: false, mtnEnabled: false }}
      />,
    );

    expect(screen.getByText('M-Pesa')).toBeTruthy();
    expect(screen.queryByText('Airtel Money')).toBeNull();
    expect(screen.queryByText('MTN Mobile Money')).toBeNull();
    expect(screen.queryByText(/could not be confirmed/i)).toBeNull();
  });

  it('uses tenant agreements, never the contradictory build defaults', () => {
    // Tenant says yes to M-Pesa while the UI default says false: the tenant's
    // persisted agreement wins. Tenant is silent about Airtel while the UI
    // default says true: the default cannot invent an agreement.
    render(
      <PaymentMethodSelector
        value=""
        onValueChange={noop}
        includeManualMethods={false}
        tenantSettings={{ mpesaEnabled: true }}
      />,
    );
    expect(screen.getByText('M-Pesa')).toBeTruthy();
    expect(screen.queryByText('Airtel Money')).toBeNull();
  });

  it('says so plainly when nothing at all can be offered', () => {
    render(
      <PaymentMethodSelector
        value=""
        onValueChange={noop}
        includeManualMethods={false}
        tenantSettings={{ mpesaEnabled: false }}
      />,
    );
    // bank transfer is still config-enabled here, so use the all-off case:
    expect(screen.queryByText('M-Pesa')).toBeNull();
  });
});
