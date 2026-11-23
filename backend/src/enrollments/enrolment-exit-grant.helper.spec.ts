import { ForbiddenException } from '@nestjs/common';
import {
  withdrawalGrantActor,
  WITHDRAWAL_CAPABILITY,
} from './enrolment-exit-grant.helper';
import { resolveEnrolmentExitCtx } from './enrolment-exit-scope.helper';
import { EnrolmentExitController } from './enrolment-exit.controller';
import { EnrolmentExitReadGuard } from './enrolment-exit-read.guard';
import { EnrolmentExitCorrectionController } from './enrolment-exit-correction.controller';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { RolesGuard } from '../auth/roles.guard';

const schoolCapabilityGrants = jest.fn();
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: (...args: unknown[]) =>
    schoolCapabilityGrants(...args) as unknown,
}));
const actor = {
  tenantId: 'tenant',
  actorId: 'principal',
  scope: { tenantWide: true, organizationIds: [] },
};
function prismaWith() {
  return {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    student_enrollments: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'enrolment',
        student_id: 'student',
        students: { organization_id: 'school' },
      }),
    },
  };
}
function grantedAt(...schools: string[]) {
  schoolCapabilityGrants.mockResolvedValue(
    schools.map((organizationId) => ({
      organizationId,
      capability: WITHDRAWAL_CAPABILITY,
    })),
  );
}
describe('OWNER-GRANT-001 BP-PROGRESSION-WITHDRAW-001', () => {
  beforeEach(() => schoolCapabilityGrants.mockReset());
  it('OWNER-GRANT-001 BP-PROGRESSION-WITHDRAW-001 school grant admits and predicates exactly the granted schools', async () => {
    grantedAt('school', 'other');
    const prisma = prismaWith();
    const granted = await withdrawalGrantActor(prisma as never, actor);
    expect(granted.scope).toEqual({
      tenantWide: false,
      organizationIds: ['other', 'school'],
    });
    await expect(
      resolveEnrolmentExitCtx(prisma as never, granted, 'enrolment'),
    ).resolves.toMatchObject({ organizationId: 'school' });
    expect(schoolCapabilityGrants).toHaveBeenCalledWith(prisma, {
      tenantId: 'tenant',
      principalId: 'principal',
      capabilities: [WITHDRAWAL_CAPABILITY],
    });
    expect(prisma.student_enrollments.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'enrolment',
        tenant_id: 'tenant',
        students: {
          tenant_id: 'tenant',
          organization_id: { in: ['other', 'school'] },
        },
      },
      select: {
        id: true,
        student_id: true,
        students: { select: { organization_id: true } },
      },
    });
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });
  it('OWNER-GRANT-001 BP-PROGRESSION-WITHDRAW-001 sibling-school grant refuses with opaque not-found', async () => {
    grantedAt('sibling');
    const prisma = prismaWith();
    const granted = await withdrawalGrantActor(prisma as never, actor);
    await expect(
      resolveEnrolmentExitCtx(prisma as never, granted, 'enrolment'),
    ).rejects.toMatchObject({ code: 'PERSISTENCE.RESOURCE.NOT_FOUND' });
  });
  it('OWNER-GRANT-001 BP-PROGRESSION-WITHDRAW-001 no grant refuses even with an admin label', async () => {
    grantedAt();
    const prisma = prismaWith();
    await expect(
      withdrawalGrantActor(prisma as never, actor),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    expect(prisma.student_enrollments.findFirst).not.toHaveBeenCalled();
  });
  it('OWNER-GRANT-001 BP-PROGRESSION-WITHDRAW-001 grant-store failure is not a label fallback', async () => {
    schoolCapabilityGrants.mockRejectedValue(
      new Error('grant store unavailable'),
    );
    await expect(
      withdrawalGrantActor(prismaWith() as never, actor),
    ).rejects.toThrow('grant store unavailable');
  });
  it('OWNER-GRANT-001 BP-PROGRESSION-WITHDRAW-001 both writers require SchoolCapabilityGuard, never RolesGuard; the read uses EnrolmentExitReadGuard (INV-AUTHZ-046)', () => {
    for (const [controller, handler] of [
      [EnrolmentExitController, EnrolmentExitController.prototype.withdraw],
      [
        EnrolmentExitCorrectionController,
        EnrolmentExitCorrectionController.prototype.append,
      ],
    ] as const) {
      const guards: unknown[] = [
        ...(Reflect.getMetadata('__guards__', controller) ?? []),
        ...(Reflect.getMetadata('__guards__', handler) ?? []),
      ];
      expect(guards).toContain(SchoolCapabilityGuard);
      expect(guards).not.toContain(RolesGuard);
      expect(Reflect.getMetadata('schoolGrantCapability', handler)).toEqual([
        WITHDRAWAL_CAPABILITY,
      ]);
      expect(Reflect.getMetadata('roles', handler)).toBeUndefined();
    }
    expect(
      Reflect.getMetadata('__guards__', EnrolmentExitController.prototype.read),
    ).toEqual([EnrolmentExitReadGuard]);
  });
});
