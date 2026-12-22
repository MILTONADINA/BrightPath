import type { Prisma } from '@prisma/client';
import { signupSafeguardSql } from './signup-safeguards-sql.helper';
import { SignupApprovalBoundary } from './signup-approval-boundary.helper';
import { SignupVerifiedPayment } from './signup-verified-payment.helper';
import { PlatformPaymentService } from '../platform-payments/platform-payment.service';
import type { PlatformPaymentRecord } from '../platform-payments/platform-payment-contract';

const expected = {
  tenantId: 'tenant-1',
  schoolId: 'school-1',
  paymentId: 'payment-1',
  invoiceId: 'invoice-1',
  quoteId: 'quote-1',
  country: 'KE',
  currency: 'KES' as const,
  amountMinor: '800000',
};
const paid = (): PlatformPaymentRecord => ({
  expected,
  provider: 'mpesa',
  merchant: 'merchant-1',
  binding: {
    providerRef: 'provider-1',
    merchantRequestId: 'merchant-request-1',
  },
  status: 'paid',
});
describe('safeguard statements as one parameterized Prisma query', () => {
  it('binds every value, repeats a reused placeholder and casts uuid and jsonb targets', async () => {
    const queryRaw = jest.fn().mockResolvedValue([{ id: 'row' }]);
    const id = '10000000-0000-4000-8000-000000000001';
    const sql = signupSafeguardSql({ $queryRaw: queryRaw });
    await expect(
      sql.query('SELECT $2, $1, $2, $3', [id, 4, '{"a":1}']),
    ).resolves.toEqual({ rows: [{ id: 'row' }] });
    const [statement] = queryRaw.mock.calls[0] as [Prisma.Sql];
    expect(statement.text).toBe('SELECT $1, $2::uuid, $3, $4::jsonb');
    expect(statement.values).toEqual([4, id, 4, '{"a":1}']);
    await sql.query('SELECT 1');
    const [bare] = queryRaw.mock.calls[1] as [Prisma.Sql];
    expect([bare.text, bare.values]).toEqual(['SELECT 1', []]);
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
    const get = jest.fn().mockResolvedValue(paid());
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
    const query = jest.fn().mockResolvedValue(billing);
    const port = new SignupVerifiedPayment(
      { reconcile },
      { get },
      { $queryRaw: query },
    );
    expect(await port.verify(expected, 'payment-1')).toEqual({
      tenantId: 'tenant-1',
      schoolId: 'school-1',
      quoteId: 'quote-1',
      offerId: 'offer-1',
      offerVersion: 1,
      amount: '8000',
      currency: 'KES',
      periodDurationMs: 1000,
      effectId: 'payment-1',
      paymentRef: 'payment-1',
      provider: 'mpesa',
      merchantRef: 'merchant-1',
    });
    expect(reconcile).toHaveBeenCalledWith(
      { tenantId: 'tenant-1', schoolId: 'school-1', paymentId: 'payment-1' },
      'mpesa',
    );
    const sql = query.mock.calls[0];
    expect(sql).toContain('tenant-1');
    expect(sql).toContain('school-1');
    expect(sql).toContain('800000');
    expect(sql).toContain('KES');
    for (const patch of [
      { status: 'pending' as const },
      { binding: null },
      { expected: { ...expected, tenantId: 'other' } },
      { expected: { ...expected, schoolId: 'other' } },
      { expected: { ...expected, paymentId: 'other' } },
      { provider: 'stripe' },
      { merchant: 'other' },
    ]) {
      query.mockClear();
      reconcile.mockResolvedValue({ ...paid(), ...patch });
      expect(await port.verify(expected, 'payment-1')).toBeNull();
      expect(query).not.toHaveBeenCalled();
    }
    reconcile.mockResolvedValue(paid());
    query.mockResolvedValue([]);
    expect(await port.verify(expected, 'payment-1')).toBeNull();
    for (const periodDurationMs of [0, NaN, 1.5]) {
      query.mockResolvedValue([{ periodDurationMs }]);
      expect(await port.verify(expected, 'payment-1')).toBeNull();
    }
  });
  it('uses the delivered coordinator refusal with no configured provider, never a permissive payment fallback', async () => {
    const ledger = {
      reserve: jest.fn(),
      get: jest.fn().mockResolvedValue(paid()),
      locate: jest.fn(),
      claim: jest.fn(),
      bind: jest.fn(),
      append: jest.fn(),
    };
    const payments = new PlatformPaymentService(
      { mode: 'practice', now: () => new Date() },
      [],
      { load: jest.fn() },
      ledger,
    );
    const query = jest.fn();
    const port = new SignupVerifiedPayment(payments, ledger, {
      $queryRaw: query,
    });
    await expect(port.verify(expected, 'payment-1')).rejects.toThrow(
      'PROVIDER_NOT_CONFIGURED',
    );
    expect(query).not.toHaveBeenCalled();
    expect(ledger.append).not.toHaveBeenCalled();
  });
});
