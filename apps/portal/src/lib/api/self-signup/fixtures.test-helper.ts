import { vi } from 'vitest';
import type { SchoolStanding, SelfSignupPort, SignupProgress, SignupQuote } from './contract';

export function quoteFixture(overrides: Partial<SignupQuote> = {}): SignupQuote {
  return {
    quoteId: 'quote-1', priceVersion: 'price-1', regionVersion: 'region-1', country: 'KE',
    quantity: 80, basis: 'expected', currency: 'KES', unitPrice: '100.00', minimum: '7500.00',
    subtotal: '8000.00', tax: null, total: '8000.00', period: 'term',
    serverNow: '2026-12-22T12:00:00Z', expiresAt: '2026-12-22T12:05:00Z', trialDays: 30, smsAllowance: 12,
    ...overrides,
  };
}
export function standingFixture(overrides: Partial<SchoolStanding> = {}): SchoolStanding {
  return {
    state: 'trial', serverNow: '2026-12-22T12:00:00Z', validUntil: '2026-12-22T12:01:00Z',
    trialEndsAt: '2026-12-29T12:00:00Z', daysLeft: 7, reminderDays: 7, paidPeriodStartsAt: null,
    quote: quoteFixture({ basis: 'active' }), canPay: true, canExport: true, ...overrides,
  };
}
export function fakeSignupPort(progress: SignupProgress = { stage: 'register' }): SelfSignupPort {
  return {
    resume: vi.fn(async () => progress),
    register: vi.fn<SelfSignupPort['register']>(async () => ({ stage: 'confirm_email' })),
    confirm: vi.fn<SelfSignupPort['confirm']>(async () => ({ stage: 'school_details' })),
    createSchool: vi.fn<SelfSignupPort['createSchool']>(async () => ({ stage: 'open' })),
    quote: vi.fn(async () => quoteFixture()),
    standing: vi.fn(async () => standingFixture()),
    pay: vi.fn<SelfSignupPort['pay']>(async () => ({ status: 'pending' })),
    requestExport: vi.fn<SelfSignupPort['requestExport']>(async () => ({ status: 'requested' })),
  };
}
export function deferred<T>() {
  let resolve: (value: T) => void = () => { throw new Error('Deferred not initialized'); };
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}
