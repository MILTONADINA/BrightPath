import 'reflect-metadata';
import { ExecutionContext } from '@nestjs/common';
import { StaffController } from './staff.controller';
import {
  STAFF_MUTATION_CONTRACT_KEY,
  StaffMutationContractGuard,
  type StaffMutationContractDeclaration,
} from './staff-mutation-contract.helper';
import { StaffBoundaryException } from './staff-boundary-errors';

/**
 * FR-003 (BP-GLOBAL-AC-004): each effectful staff mutation declares its
 * durable idempotency contract (ZERO_OR_ONE) bound to operation, intent,
 * actor/scope and semantic digest; the shared IdempotencyInterceptor answers
 * IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST for a reused key.
 */
const INTENT = '0b7f6f4e-6c1d-4a7e-9d55-2b9c3a1f8e21';

function ctx(headers: Record<string, string>, body?: unknown) {
  const req: Record<string, unknown> = { headers, body };
  const context = {
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  return { context, req };
}

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof StaffBoundaryException ? error.code : 'other';
  }
  return undefined;
}

describe('FR-003 staff mutation idempotency contract', () => {
  const guard = new StaffMutationContractGuard();

  it.each([
    ['create', 'staff.create'],
    ['update', 'staff.update'],
    ['remove', 'staff.exit.schedule'],
  ] as const)('declares ZERO_OR_ONE on %s', (method, operation) => {
    const declared = Reflect.getMetadata(
      STAFF_MUTATION_CONTRACT_KEY,
      StaffController.prototype[method],
    ) as StaffMutationContractDeclaration;

    expect(declared).toMatchObject({
      operation,
      effect: 'ZERO_OR_ONE',
      key: 'Idempotency-Key',
      reuseCode: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      indeterminateCode: 'IDEMPOTENCY_OUTCOME_INDETERMINATE',
    });
    expect(declared.binding).toEqual([
      'operation',
      'actor',
      'tenant',
      'school',
      'digest',
    ]);
  });

  it('denies a mutation without an Idempotency-Key (428)', () => {
    const { context } = ctx({});
    expect(codeOf(() => guard.canActivate(context))).toBe(
      'STAFF.IDEMPOTENCY.KEY_REQUIRED',
    );
  });

  it('denies a key that is not a UUID', () => {
    const { context } = ctx({ 'idempotency-key': 'staff-123' });
    expect(codeOf(() => guard.canActivate(context))).toBe(
      'STAFF.IDEMPOTENCY.KEY_INVALID',
    );
  });

  it('denies a body intent_id that names a different intent', () => {
    const { context } = ctx(
      { 'idempotency-key': INTENT },
      { intent_id: '5a1d2c3b-4e5f-4a6b-8c7d-9e0f1a2b3c4d' },
    );
    expect(codeOf(() => guard.canActivate(context))).toBe(
      'STAFF.IDEMPOTENCY.KEY_INVALID',
    );
  });

  it('binds the header intent (and an equal body intent_id) to the request', () => {
    const { context, req } = ctx(
      { 'idempotency-key': INTENT },
      { intent_id: INTENT },
    );
    expect(guard.canActivate(context)).toBe(true);
    expect(req.staffMutationIntent).toBe(INTENT);
  });

  it('accepts the legacy x-idempotency-key alias', () => {
    const { context, req } = ctx({ 'x-idempotency-key': INTENT });
    expect(guard.canActivate(context)).toBe(true);
    expect(req.staffMutationIntent).toBe(INTENT);
  });
});
