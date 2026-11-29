/**
 * US-19.10 / FR-021 (BP-PAYMENT-ACCESSIBLE-UX-001): the shared-device,
 * low-literacy payer view, rendered as the real component tree over a fake
 * transport (the backend client). Catalogues are the real en/fr files.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createInstance } from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import en from '@/i18n/languages/en/payments.json';
import fr from '@/i18n/languages/fr/payments.json';

type SessionListener = (event: 'SIGNED_IN' | 'SIGNED_OUT' | 'REFRESHED') => void;
const sessionListeners = new Set<SessionListener>();
const transport = { get: vi.fn() };

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (...args: unknown[]) => transport.get(...args) },
}));
vi.mock('@/lib/api/auth/web-session-core', () => ({
  onWebSessionChange: (listener: SessionListener) => {
    sessionListeners.add(listener);
    return () => sessionListeners.delete(listener);
  },
}));

import { PayerPaymentFlow } from './PayerPaymentFlow';

async function renderFlow(lng: 'en' | 'fr' = 'en') {
  const i18n = createInstance();
  await i18n
    .use(initReactI18next)
    .init({ lng, resources: { en: { payments: en }, fr: { payments: fr } }, ns: ['payments'] });
  return render(
    <I18nextProvider i18n={i18n}>
      <PayerPaymentFlow intentId="11111111-1111-4111-8111-111111111111" />
    </I18nextProvider>,
  );
}

const wire = (state: string, amount = '1500.00') => ({
  data: {
    id: '11111111-1111-4111-8111-111111111111',
    state,
    reserved_amount: amount,
    currency: 'KES',
    created_at: '2026-01-02T03:04:05.000Z',
    last_checked_at: '2026-01-03T03:04:05.000Z',
  },
});
const lostResponse = () => Object.assign(new Error('timeout of 10000ms exceeded'), { code: 'ECONNABORTED' });

beforeEach(() => {
  sessionListeners.clear();
  transport.get.mockReset();
  window.localStorage.clear();
  window.sessionStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

describe('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 exact fee and currency', () => {
  it('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 shows the exact wire amount with its currency and never rounds it', async () => {
    transport.get.mockResolvedValue(wire('reserved', '1234.567891'));
    await renderFlow();
    expect(await screen.findByText('KES 1,234.567891')).toBeInTheDocument();
    expect(screen.queryByText(/1,234\.57|1,235/)).toBeNull();
    expect(screen.getByLabelText('1234.567891 K E S')).toBeInTheDocument();
  });

  it('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 localises the display while the digits and currency stay exact', async () => {
    transport.get.mockResolvedValue(wire('reserved', '1500.00'));
    await renderFlow('fr');
    const amount = await screen.findByLabelText('1500.00 K E S');
    expect(amount.textContent?.replace(/\s/g, ' ')).toBe('KES 1 500,00');
    expect(screen.getByText(fr.payer_view.status.reserved.label)).toBeInTheDocument();
  });

  it('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 offers safe non-charging alternatives and no pay or retry-pay action', async () => {
    transport.get.mockResolvedValue(wire('reserved'));
    await renderFlow();
    expect(await screen.findByText(en.payer_view.alternative_office)).toBeInTheDocument();
    expect(screen.getByText(en.payer_view.alternative_help)).toBeInTheDocument();
    const labels = screen.getAllByRole('button').map((b) => b.textContent);
    expect(labels).toEqual([en.payer_view.check_again, en.payer_view.finish]);
    expect(transport.get).toHaveBeenCalledTimes(1);
  });
});

describe('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 uncertain outcomes', () => {
  it('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 a timed-out read says reconciliation pending and never paid or failed', async () => {
    transport.get.mockRejectedValue(lostResponse());
    await renderFlow();
    expect(await screen.findByText('Reconciliation pending')).toBeInTheDocument();
    expect(screen.getByText(/Do not pay again/)).toBeInTheDocument();
    expect(screen.queryByText(/failed|not completed|settled|paid|declined/i)).toBeNull();
  });

  it('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 a timeout on a later check keeps the exact fee and still says pending', async () => {
    transport.get.mockResolvedValueOnce(wire('reserved')).mockRejectedValueOnce(lostResponse());
    await renderFlow();
    expect(await screen.findByText('Waiting for the provider')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: en.payer_view.check_again }));
    expect(await screen.findByText('Reconciliation pending')).toBeInTheDocument();
    expect(screen.getByText('KES 1,500.00')).toBeInTheDocument();
    expect(screen.queryByText(/failed|not completed|settled/i)).toBeNull();
  });

  it('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 an indeterminate or unproven-settled record reads pending, not settled', async () => {
    for (const state of ['indeterminate', 'settled']) {
      transport.get.mockResolvedValue(wire(state));
      const { unmount } = await renderFlow();
      expect(await screen.findByText('Reconciliation pending')).toBeInTheDocument();
      unmount();
    }
  });

  it('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 shows no hardship score, overdue label or prior payment timing', async () => {
    transport.get.mockResolvedValue(wire('indeterminate'));
    const { container } = await renderFlow();
    await screen.findByText('Reconciliation pending');
    const text = container.textContent ?? '';
    expect(text).not.toMatch(/overdue|late|risk|score|hardship|restrict|penalt|history|2026|ago/i);
  });
});

describe('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 shared-device privacy', () => {
  it('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 keeps nothing on screen or in client storage after the flow ends', async () => {
    const local = vi.spyOn(Storage.prototype, 'setItem');
    transport.get.mockResolvedValue(wire('reserved'));
    const { container } = await renderFlow();
    expect(await screen.findByText('KES 1,500.00')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: en.payer_view.finish }));
    expect(await screen.findByText(en.payer_view.cleared_title)).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/KES|1,500|1500|Waiting|11111111/);
    expect(local).not.toHaveBeenCalled();
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
  });

  it('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 clears the detail when the session changes hands and ignores a late read', async () => {
    let release: (value: ReturnType<typeof wire>) => void = () => undefined;
    transport.get.mockReturnValue(new Promise((resolve) => { release = resolve; }));
    const { container } = await renderFlow();
    act(() => sessionListeners.forEach((l) => l('SIGNED_IN')));
    expect(await screen.findByText(en.payer_view.cleared_title)).toBeInTheDocument();
    await act(async () => release(wire('reserved')));
    expect(container.textContent).not.toMatch(/KES|1,500/);
  });

  it('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 a token refresh for the same person does not clear the screen', async () => {
    transport.get.mockResolvedValue(wire('reserved'));
    await renderFlow();
    await screen.findByText('KES 1,500.00');
    act(() => sessionListeners.forEach((l) => l('REFRESHED')));
    expect(screen.getByText('KES 1,500.00')).toBeInTheDocument();
  });
});

describe('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 accessibility', () => {
  it('US-19.10 BP-PAYMENT-ACCESSIBLE-UX-001 has a labelled landmark, a focused heading, live status and 48px targets', async () => {
    transport.get.mockResolvedValue(wire('reserved'));
    await renderFlow();
    const heading = await screen.findByRole('heading', { level: 1, name: en.payer_view.title });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(screen.getByRole('region', { name: en.payer_view.title })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveAttribute('aria-live', 'polite');
    for (const button of screen.getAllByRole('button')) {
      expect(button).toHaveStyle({ minHeight: '48px', minWidth: '48px' });
    }
  });
});
