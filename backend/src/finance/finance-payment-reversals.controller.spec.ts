import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { validateSync } from 'class-validator';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { FinancePaymentReversalsController } from './finance-payment-reversals.controller';
import { RequestPaymentReversalDto } from './dto/request-payment-reversal.dto';
import { RejectPaymentReversalDto } from './dto/reject-payment-reversal.dto';
import { requirePaymentReversalIdempotencyKey } from './payment-reversal-core.helper';

const PAYMENT = '44444444-4444-4444-8444-444444444444';

function rolesOf(method: keyof FinancePaymentReversalsController): string[] {
  return Reflect.getMetadata(
    ROLES_KEY,
    FinancePaymentReversalsController.prototype[method] as object,
  );
}

describe('FinancePaymentReversalsController role separation (BP-PAYMENT-REVERSAL-001)', () => {
  it('lets finance preparers and bursars request, but not the principal or admin', () => {
    expect(rolesOf('requestReversal')).toEqual([
      UserRole.FINANCE,
      UserRole.BURSAR,
    ]);
    expect(rolesOf('requestReversal')).not.toContain(UserRole.PRINCIPAL);
    expect(rolesOf('requestReversal')).not.toContain(UserRole.ADMIN);
  });

  it('lets only the bursar or principal decide; a finance preparer cannot approve by role', () => {
    expect(rolesOf('approveReversal')).toEqual([
      UserRole.BURSAR,
      UserRole.PRINCIPAL,
    ]);
    expect(rolesOf('approveReversal')).not.toContain(UserRole.FINANCE);
    expect(rolesOf('rejectReversal')).toEqual([
      UserRole.BURSAR,
      UserRole.PRINCIPAL,
    ]);
    expect(rolesOf('rejectReversal')).not.toContain(UserRole.FINANCE);
  });
});

describe('payment reversal decision routes are rate-limited (BP-PAYMENT-REVERSAL-001)', () => {
  const throttled = (method: keyof FinancePaymentReversalsController) => ({
    limit: Reflect.getMetadata(
      'THROTTLER:LIMITlong',
      FinancePaymentReversalsController.prototype[method] as object,
    ),
    ttl: Reflect.getMetadata(
      'THROTTLER:TTLlong',
      FinancePaymentReversalsController.prototype[method] as object,
    ),
  });

  it('applies the same long-window limit to request, approve and reject', () => {
    for (const method of [
      'requestReversal',
      'approveReversal',
      'rejectReversal',
    ] as const) {
      expect(throttled(method)).toEqual({ limit: 10, ttl: 60000 });
    }
  });
});

describe('payment reversal DTO and idempotency key', () => {
  it('rejects a blank reason before it reaches the database check', () => {
    const dto = Object.assign(new RequestPaymentReversalDto(), {
      reason: '   ',
    });
    expect(validateSync(dto).length).toBeGreaterThan(0);
  });

  it('rejects a whitespace-only rejection note (approver must state why)', () => {
    const dto = Object.assign(new RejectPaymentReversalDto(), {
      note: '   ',
    });
    expect(validateSync(dto).length).toBeGreaterThan(0);
  });

  it('accepts a reason and a rejection note of ordinary text', () => {
    const request = Object.assign(new RequestPaymentReversalDto(), {
      reason: 'Cheque bounced',
    });
    const reject = Object.assign(new RejectPaymentReversalDto(), {
      note: 'Recorded correctly',
    });
    expect(validateSync(request)).toHaveLength(0);
    expect(validateSync(reject)).toHaveLength(0);
  });

  it('binds the idempotency key to the payment it reverses', () => {
    const key = `reversal:${PAYMENT}:cheque-004512`;
    expect(requirePaymentReversalIdempotencyKey(PAYMENT, key)).toBe(key);
    expect(() =>
      requirePaymentReversalIdempotencyKey(
        '99999999-9999-4999-8999-999999999999',
        key,
      ),
    ).toThrow(BadRequestException);
    expect(() =>
      requirePaymentReversalIdempotencyKey(PAYMENT, undefined),
    ).toThrow(BadRequestException);
  });
});
