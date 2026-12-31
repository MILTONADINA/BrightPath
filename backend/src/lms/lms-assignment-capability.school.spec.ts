/**
 * Feature 65 FR-008: the assignment capability port is asked with the school of
 * the assignment being acted on, so a grant at one school never acts at another.
 */
import 'reflect-metadata';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import { LMS_ASSIGNMENT_MODEL_CAPABILITIES as CAP } from '../common/capabilities/lms-assignment-model.capabilities';
import { asTx } from '../common/testing/prisma-double.spec-helper';
import {
  LmsAssignmentModelCapabilityGuard,
  RequireLmsAssignmentModelCapability,
} from './lms-assignment-model-capability.guard';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = '22222222-2222-4222-8222-222222222222';
const SCHOOL_B = '33333333-3333-4333-8333-333333333333';
const AT_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const AT_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const NO_SCHOOL = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

class Routes {
  @RequireLmsAssignmentModelCapability(CAP.PUBLISH)
  publish(): void {}
}

const schools: Record<string, string | null> = {
  [AT_A]: SCHOOL_A,
  [AT_B]: SCHOOL_B,
  [NO_SCHOOL]: null,
};

/** A grant source holding the capability at school A only. */
const source = {
  has: jest.fn((query: { organizationId?: string }) =>
    Promise.resolve(query.organizationId === SCHOOL_A),
  ),
};

const prisma = {
  lms_assignments: {
    findFirst: jest.fn(
      ({ where }: { where: { id: string; tenant_id: string } }) =>
        Promise.resolve(
          where.tenant_id === TENANT && where.id in schools
            ? { organization_id: schools[where.id] }
            : null,
        ),
    ),
  },
};

const context = (id: string): ExecutionContext =>
  ({
    getHandler: () => Routes.prototype.publish,
    getClass: () => Routes,
    switchToHttp: () => ({
      getRequest: () => ({
        params: { id },
        user: { sub: 'teacher-1', tenant_id: TENANT },
      }),
    }),
  }) as ExecutionContext;

describe('LMS assignment capability, FR-008', () => {
  const guard = new LmsAssignmentModelCapabilityGuard(
    new Reflector(),
    source,
    asTx(prisma),
  );

  it('OWNER-GRANT-001 FR-008: a grant at school A acts on an assignment of school A and not on one of school B', async () => {
    await expect(guard.canActivate(context(AT_A))).resolves.toBe(true);
    await expect(guard.canActivate(context(AT_B))).rejects.toMatchObject({
      code: ErrorCode.LMS_CAPABILITY_DENIED,
    });
  });

  it.each([
    ['an assignment with no school', NO_SCHOOL],
    ['an assignment the tenant does not have', SCHOOL_A],
    ['an id that is not a uuid', 'asg-1'],
  ])('OWNER-GRANT-001 FR-008: %s is refused', async (_name, id) => {
    await expect(guard.canActivate(context(id))).rejects.toMatchObject({
      code: ErrorCode.LMS_CAPABILITY_DENIED,
    });
  });
});
