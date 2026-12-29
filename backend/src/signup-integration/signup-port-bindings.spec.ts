import { Prisma } from '@prisma/client';
import { signupSafeguardSql } from './signup-safeguards-sql.helper';
import { SignupApprovalBoundary } from './signup-approval-boundary.helper';
import { UnconfiguredSchoolPayment } from '../tenancy-lifecycle/trial-lifecycle.port';
import { SignupIntegrationModule } from './signup-integration.module';
import {
  refusingSignupAcceptedQuotes,
  refusingSignupPaymentEvidence,
  type SignupPaymentRecord,
} from './signup-payment.port';
import { SignupVerifiedPayment } from './signup-verified-payment.helper';
import { signupTrialOffers } from './signup-published-trial-offer.helper';
import { ApprovedPriceReader } from '../platform-pricing/approved-price.reader';
import { priceListSignupTrialTerms } from './signup-price-list-terms.helper';
import {
  refusingSignupTrialTerms,
  SIGNUP_TRIAL_TERMS,
} from './signup-trial-terms.port';

const expected = {
  tenantId: 'tenant-1',
  schoolId: 'school-1',
  paymentId: 'payment-1',
  quoteId: 'quote-1',
  currency: 'KES',
  amountMinor: '800000',
};
const paid = (): SignupPaymentRecord => ({
  expected,
  provider: 'mpesa',
  merchant: 'merchant-1',
  binding: { providerRef: 'provider-1' },
  status: 'paid',
});
describe('safeguard statements on the Prisma connection', () => {
  it('passes the tagged statement through untouched and returns its rows', async () => {
    const queryRaw = jest.fn().mockResolvedValue([{ id: 'row' }]);
    const sql = signupSafeguardSql({ $queryRaw: queryRaw });
    const statement = Prisma.sql`SELECT ${4}, ${'a'}::text`;
    await expect(sql.query(statement)).resolves.toEqual({
      rows: [{ id: 'row' }],
    });
    expect(queryRaw).toHaveBeenCalledWith(statement);
    expect(statement.values).toEqual([4, 'a']);
  });
});

describe('delivered approver and verified-payment port bridges', () => {
  it('binds exact school/family/person and prompts only for the missing approver at an approval step', async () => {
    const decision = jest.fn().mockResolvedValue('APPROVER_NOT_NAMED_YET');
    const boundary = new SignupApprovalBoundary({ decision });
    const input = {
      organizationId: 'leaf-1',
      family: 'admissions.offer_terms',
      actorId: 'person-2',
      subjectId: 'person-1',
    };
    await expect(boundary.require(input)).rejects.toMatchObject({
      response: { code: 'SCHOOL_APPROVER_REQUIRED' },
    });
    expect(decision).toHaveBeenCalledWith(
      'leaf-1',
      'admissions.offer_terms',
      'person-2',
    );
    decision.mockResolvedValue('APPROVER_NOT_NAMED');
    await expect(boundary.require(input)).rejects.toMatchObject({
      response: { code: 'SCHOOL_APPROVER_NOT_GRANTED' },
    });
    decision.mockResolvedValue('NAMED_APPROVER');
    await expect(boundary.require(input)).resolves.toBeUndefined();
    const own = { ...input, actorId: input.subjectId };
    await expect(boundary.require(own)).rejects.toMatchObject({
      response: { code: 'SCHOOL_SELF_APPROVAL_REFUSED' },
    });
    // A one-person school: nobody is named, so the founder gets the prompt.
    decision.mockResolvedValue('APPROVER_NOT_NAMED_YET');
    await expect(boundary.require(own)).rejects.toMatchObject({
      response: { code: 'SCHOOL_APPROVER_REQUIRED' },
    });
  });
  it('requires fresh conclusive evidence and accepted quote/offer/window before reopening', async () => {
    const reserved = jest.fn().mockResolvedValue(paid());
    const reconcile = jest.fn().mockResolvedValue(paid());
    const billing = [
      {
        quoteId: 'quote-1',
        offerId: 'offer-1',
        offerVersion: 1,
        amount: '8000',
        currency: 'KES',
        periodDurationMs: 1000,
      },
    ];
    const read = jest.fn().mockResolvedValue(billing);
    const port = new SignupVerifiedPayment({ reserved, reconcile }, { read });
    expect(await port.verify(expected, 'payment-1')).toEqual({
      tenantId: 'tenant-1',
      schoolId: 'school-1',
      quoteId: 'quote-1',
      offerId: 'offer-1',
      offerVersion: 1,
      amount: '8000',
      currency: 'KES',
      periodDurationMs: 1000,
      paymentId: 'payment-1',
      effectId: 'payment-1',
      paymentRef: 'provider-1',
      provider: 'mpesa',
      merchantRef: 'merchant-1',
    });
    expect(reconcile).toHaveBeenCalledWith(
      { tenantId: 'tenant-1', schoolId: 'school-1', paymentId: 'payment-1' },
      'mpesa',
    );
    expect(read).toHaveBeenCalledWith(expected, {
      quoteId: 'quote-1',
      amountMinor: '800000',
      currency: 'KES',
    });
    for (const patch of [
      { status: 'pending' },
      { binding: null },
      { binding: {} },
      { binding: { providerRef: '' } },
      { expected: { ...expected, tenantId: 'other' } },
      { expected: { ...expected, schoolId: 'other' } },
      { expected: { ...expected, paymentId: 'other' } },
      { provider: 'stripe' },
      { merchant: 'other' },
    ]) {
      read.mockClear();
      reconcile.mockResolvedValue({ ...paid(), ...patch });
      expect(await port.verify(expected, 'payment-1')).toBeNull();
      expect(read).not.toHaveBeenCalled();
    }
    reconcile.mockResolvedValue(paid());
    for (const patch of [
      { quoteId: 'quote-2' },
      { amount: '7999' },
      { currency: 'UGX' },
    ]) {
      read.mockResolvedValue([{ ...billing[0], ...patch }]);
      expect(await port.verify(expected, 'payment-1')).toBeNull();
    }
    read.mockResolvedValue([]);
    expect(await port.verify(expected, 'payment-1')).toBeNull();
    read.mockResolvedValue([...billing, ...billing]);
    expect(await port.verify(expected, 'payment-1')).toBeNull();
    for (const periodDurationMs of [0, NaN, 1.5]) {
      read.mockResolvedValue([{ periodDurationMs }]);
      expect(await port.verify(expected, 'payment-1')).toBeNull();
    }
  });
  it('verifies nothing while no payments owner is bound, never a permissive fallback', async () => {
    const read = jest.spyOn(refusingSignupAcceptedQuotes, 'read');
    await expect(
      new SignupVerifiedPayment().verify(expected, 'payment-1'),
    ).resolves.toBeNull();
    expect(read).not.toHaveBeenCalled();
    await expect(
      refusingSignupPaymentEvidence.reconcile(expected, 'mpesa'),
    ).rejects.toThrow('SIGNUP_PAYMENT_UNBOUND');
    await expect(
      refusingSignupAcceptedQuotes.read(expected, expected),
    ).resolves.toEqual([]);
    read.mockRestore();
  });
});

describe('INV-AUTHZ-554 the price and payment ports sign-up owns refuse by default', () => {
  const scope = { tenantId: 'tenant-1', schoolId: 'school-1' };

  it('is not what the module binds: the price list is', () => {
    const providers = Reflect.getMetadata(
      'providers',
      SignupIntegrationModule,
    ) as Array<{ provide?: symbol; useFactory?: unknown; inject?: unknown[] }>;
    const bound = providers.find((p) => p.provide === SIGNUP_TRIAL_TERMS);
    expect(bound?.useFactory).toBe(priceListSignupTrialTerms);
    expect(bound?.inject).toEqual([ApprovedPriceReader]);
  });

  it('publishes no trial terms, so no offer is issued and nothing is written', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ country_code: 'KE', currency: 'KES' }]);
    await expect(
      refusingSignupTrialTerms.read({ $queryRaw: queryRaw }, 'KE'),
    ).resolves.toBeNull();
    expect(queryRaw).not.toHaveBeenCalled();
    await expect(
      signupTrialOffers(refusingSignupTrialTerms)({ $queryRaw: queryRaw })(
        scope,
      ),
    ).rejects.toMatchObject({
      response: { code: 'SCHOOL_TRIAL_OFFER_UNAVAILABLE' },
    });
    // The school's own read only; no offer is inserted.
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('verifies no school payment', async () => {
    await expect(new UnconfiguredSchoolPayment().verify()).resolves.toBeNull();
  });
});
