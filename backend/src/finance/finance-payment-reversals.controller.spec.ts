import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { validateSync } from 'class-validator';
import { SCHOOL_CAPABILITY_KEY } from '../auth/role-grants/school-capability.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { rolesHolding } from '../auth/role-grants/first-school-role.catalogue';
import { FinancePaymentReversalsController } from './finance-payment-reversals.controller';
import { RequestPaymentReversalDto } from './dto/request-payment-reversal.dto';
import { RejectPaymentReversalDto } from './dto/reject-payment-reversal.dto';
import { requirePaymentReversalIdempotencyKey } from './payment-reversal-core.helper';

const PAYMENT = '44444444-4444-4444-8444-444444444444';

function capabilityOf(
  method: keyof FinancePaymentReversalsController,
): string[] {
  return Reflect.getMetadata(
    SCHOOL_CAPABILITY_KEY,
    FinancePaymentReversalsController.prototype[method] as object,
  );
}

describe('FinancePaymentReversalsController role separation (BP-PAYMENT-REVERSAL-001)', () => {
  it('LB-06-F04: the request route needs the list A record capability, never a role label', () => {
    expect(capabilityOf('requestReversal')).toEqual([
      'BP-PAYMENT-REVERSAL-001',
    ]);
    // OWNER-GRANT-001 closed catalogue: only the finance preparer records.
    expect(rolesHolding('BP-PAYMENT-REVERSAL-001')).toEqual([
      'finance_preparer',
    ]);
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        FinancePaymentReversalsController.prototype.requestReversal as object,
      ),
    ).toBeUndefined();
  });

  it('LB-06-F04: only the APPROVE duty decides, so the recording role cannot approve', () => {
    expect(capabilityOf('approveReversal')).toEqual([
      'BP-PAYMENT-REVERSAL-001:APPROVE',
    ]);
    expect(capabilityOf('rejectReversal')).toEqual([
      'BP-PAYMENT-REVERSAL-001:APPROVE',
    ]);
    expect(rolesHolding('BP-PAYMENT-REVERSAL-001:APPROVE')).toEqual([
      'finance_approver',
    ]);
    expect(rolesHolding('BP-PAYMENT-REVERSAL-001')).not.toContain(
      'finance_approver',
    );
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
