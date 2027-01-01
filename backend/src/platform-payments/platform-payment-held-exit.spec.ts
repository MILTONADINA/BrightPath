/**
 * Feature 93 H-1..H-5 (PROVISIONAL): the rule of a held payment's two exits.
 */
import {
  assertHeldExit,
  type HeldExitDraft,
  type HeldPaymentFacts,
  type OpenInvoiceFacts,
} from './platform-payment-held-exit';

const DRAFTER = '11111111-1111-4111-8111-111111111111';
const APPROVER = '22222222-2222-4222-8222-222222222222';

const payment: HeldPaymentFacts = {
  tenantId: 't1',
  currency: 'KES',
  amountMinor: '150000',
  held: true,
};
const invoice: OpenInvoiceFacts = {
  id: 'inv-1',
  tenantId: 't1',
  currency: 'KES',
  outstandingMinor: '150000',
  open: true,
};
const apply: HeldExitDraft = {
  exit: 'apply',
  invoiceId: 'inv-1',
  draftedBy: DRAFTER,
  reason: 'provider confirmed the school paid',
};
const owed: HeldExitDraft = {
  exit: 'return_owed',
  draftedBy: DRAFTER,
  reason: 'paid twice',
};

const code = (run: () => unknown) => {
  try {
    run();
    return 'admitted';
  } catch (error) {
    return (error as { code: string }).code;
  }
};

describe('H-1 two platform operators', () => {
  it.each([apply, owed])('admits a second operator for $exit', (draft) => {
    expect(code(() => assertHeldExit(payment, draft, APPROVER, invoice))).toBe(
      'admitted',
    );
  });

  it.each([
    ['the drafter approving', DRAFTER, apply.reason],
    ['no approver', '', apply.reason],
    ['a blank reason', APPROVER, '   '],
  ])('refuses %s', (_name, approver, reason) => {
    expect(
      code(() =>
        assertHeldExit(payment, { ...apply, reason }, approver, invoice),
      ),
    ).toBe('PLATFORM_PAYMENT_EXIT_REFUSED');
  });
});

describe('H-2 and H-4 apply takes exactly one matching open invoice', () => {
  it.each<[string, Partial<OpenInvoiceFacts> | null]>([
    ['another tenant', { tenantId: 't2' }],
    ['another currency', { currency: 'USD' }],
    ['one minor unit more', { outstandingMinor: '150001' }],
    ['one minor unit less', { outstandingMinor: '149999' }],
    ['a closed invoice', { open: false }],
    ['another invoice than drafted', { id: 'inv-2' }],
    ['no invoice', null],
  ])('refuses %s', (_name, change) => {
    const target = change === null ? undefined : { ...invoice, ...change };
    expect(code(() => assertHeldExit(payment, apply, APPROVER, target))).toBe(
      'PLATFORM_PAYMENT_EXIT_REFUSED',
    );
  });

  it('refuses a payment that is not held, for either exit', () => {
    for (const draft of [apply, owed])
      expect(
        code(() =>
          assertHeldExit({ ...payment, held: false }, draft, APPROVER, invoice),
        ),
      ).toBe('PLATFORM_PAYMENT_EXIT_REFUSED');
  });
});
