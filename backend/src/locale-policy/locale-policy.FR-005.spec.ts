import { NotFoundException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  LocalePolicyAdmissionGuard,
  RELEASE_OPERATION_DISABLED_BODY,
} from './locale-policy-admission.guard';
import {
  LOCALE_POLICY_OPERATIONS,
  operationAdmitted,
} from './locale-policy-operations.catalogue';

/**
 * FR-005 (BP-RELEASE-AC-001): an operation the release profile does not admit
 * has no reachable success path. FIRST_SCHOOL_PORTAL_V1 is unapproved, so every
 * operation answers the byte-identical RELEASE.OPERATION.DISABLED 404 before any
 * guard or domain read; rights and safeguarding are specifically denied.
 */
function run(op: string | undefined): unknown {
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(op),
  } as unknown as Reflector;
  const ctx = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({}) }),
  } as unknown as ExecutionContext;
  try {
    new LocalePolicyAdmissionGuard(reflector).canActivate(ctx);
    return 'admitted';
  } catch (error) {
    return error;
  }
}

describe('FR-005 no reachable success path without profile admission', () => {
  // A release-restricted runtime with no signed manifest: the posture FR-005 is
  // about. Elsewhere ADM-1 (provisional) decides.
  const saved = process.env.NODE_ENV;
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
  });
  afterEach(() => {
    process.env.NODE_ENV = saved;
  });

  it('admits no operation of this feature', () => {
    expect(Array.from(LOCALE_POLICY_OPERATIONS).length).toBeGreaterThan(0);
    for (const op of LOCALE_POLICY_OPERATIONS)
      expect(operationAdmitted(op.id)).toBe(false);
  });

  it('denies every operation with the identical registered body', () => {
    const bodies = LOCALE_POLICY_OPERATIONS.map((op) => {
      const error = run(op.id);
      expect(error).toBeInstanceOf(NotFoundException);
      return JSON.stringify((error as NotFoundException).getResponse());
    });
    expect(new Set(bodies).size).toBe(1);
    expect(JSON.parse(bodies[0])).toEqual(RELEASE_OPERATION_DISABLED_BODY);
  });

  it('specifically denies the rights-intake and erasure routes', () => {
    for (const op of [
      'PRIVACY_RIGHTS_CASE_OPEN',
      'PRIVACY_ERASURE_PLAN_APPROVE',
      'PRIVACY_ERASURE_PLAN_EXECUTE',
    ]) {
      expect(run(op)).toBeInstanceOf(NotFoundException);
    }
  });

  it('fails closed for a handler that declares no operation', () => {
    expect(run(undefined)).toBeInstanceOf(NotFoundException);
  });

  it('exposes no combined safeguarding operation in the catalogue', () => {
    expect(
      LOCALE_POLICY_OPERATIONS.some((op) =>
        /SAFEGUARD|RISK|COMBINED/.test(op.id),
      ),
    ).toBe(false);
  });
});
