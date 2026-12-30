import { ForbiddenException } from '@nestjs/common';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { RolesGuard } from '../auth/roles.guard';
import { EnrolmentCreateController } from './enrolment-create.controller';
import { EnrolmentPrerequisiteController } from './enrolment-prerequisite.controller';
import { EnrolmentPolicyController } from './enrolment-policy.controller';
import { EnrolmentPolicyService } from './enrolment-policy.service';
import { EnrolmentCreateService } from './enrolment-create.service';
import { EnrolmentPrerequisiteService } from './enrolment-prerequisite.service';
import {
  enrolmentGrantScope,
  ENROLMENT_CREATE_CAPABILITY,
} from './enrolment-grant-scope.helper';

const schoolCapabilityGrants = jest.fn();
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  ...jest.requireActual('../auth/role-grants/school-capability-grants.helper'),
  schoolCapabilityGrants: (...args: unknown[]) =>
    schoolCapabilityGrants(...args) as unknown,
}));

const title = 'OWNER-GRANT-001 BP-ENROLMENT-CREATE-001';
const prisma = {
  user_roles: {
    findMany: jest
      .fn()
      .mockResolvedValue([{ role: 'admin', organization_id: null }]),
  },
  $transaction: jest.fn().mockRejectedValue(new Error('transaction reached')),
};
const audit = { logAwait: jest.fn() };
const request = {
  organization_id: 'school',
  learner_id: 'learner',
  cohort_version_id: 'cohort',
  prerequisite_record_id: 'record',
  effective_from: '2026-01-01',
  prerequisite_kind: 'ACCEPTED_OFFER',
  intent_id: 'intent',
};
const actions = [
  () =>
    new EnrolmentCreateService(prisma as never).create(
      'tenant',
      'actor',
      request,
    ),
  () =>
    new EnrolmentPrerequisiteService(prisma as never, audit as never).authorize(
      'tenant',
      'actor',
      request,
    ),
  // 2026-12-11 delegated decision (not owner-signed): the two policy writes
  // are decided by the same current grant, never by an ADMIN/PRINCIPAL label.
  () =>
    new EnrolmentPolicyService(prisma as never, audit as never).draft(
      'tenant',
      'actor',
      {
        organization_id: 'school',
        prerequisite_kinds: ['ACCEPTED_OFFER'],
        intent_id: 'intent',
      } as never,
    ),
  () =>
    new EnrolmentPolicyService(prisma as never, audit as never).publish(
      'tenant',
      'actor',
      'version',
      { organization_id: 'school', intent_id: 'intent' } as never,
    ),
];

function grantedAt(...schools: string[]) {
  schoolCapabilityGrants.mockResolvedValue(
    schools.map((organizationId) => ({
      organizationId,
      capability: ENROLMENT_CREATE_CAPABILITY,
    })),
  );
}

describe(title, () => {
  beforeEach(() => {
    jest.clearAllMocks();
    schoolCapabilityGrants.mockReset();
  });

  it(`${title} returns exactly the distinct granted schools, never tenant-wide label scope`, async () => {
    grantedAt('school', 'sibling', 'school');
    await expect(
      enrolmentGrantScope(prisma as never, 'tenant', 'actor'),
    ).resolves.toEqual({
      tenantWide: false,
      organizationIds: ['school', 'sibling'],
    });
    expect(schoolCapabilityGrants).toHaveBeenCalledWith(prisma, {
      tenantId: 'tenant',
      principalId: 'actor',
      capabilities: [ENROLMENT_CREATE_CAPABILITY],
    });
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it.each(actions)(
    `${title} a school grant admits without a label lookup`,
    async (action) => {
      grantedAt('school');
      await expect(action()).rejects.toThrow('transaction reached');
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    },
  );

  it.each(actions)(
    `${title} sibling-school grant refuses before a transaction`,
    async (action) => {
      grantedAt('sibling');
      await expect(action()).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    },
  );

  it.each(actions)(
    `${title} no grant refuses even with an admin label row`,
    async (action) => {
      grantedAt();
      await expect(action()).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    },
  );

  it(`${title} grant-store errors propagate`, async () => {
    schoolCapabilityGrants.mockRejectedValue(
      new Error('grant store unavailable'),
    );
    await expect(
      enrolmentGrantScope(prisma as never, 'tenant', 'actor'),
    ).rejects.toThrow('grant store unavailable');
  });

  it.each([
    [EnrolmentCreateController, ['create']],
    [EnrolmentPrerequisiteController, ['authorize']],
    [EnrolmentPolicyController, ['draft', 'publish']],
  ] as const)(
    `${title} controller uses the capability guard, never RolesGuard`,
    (controller, methods) => {
      const guards = Reflect.getMetadata('__guards__', controller) as unknown[];
      expect(guards).toContain(SchoolCapabilityGuard);
      expect(guards).not.toContain(RolesGuard);
      expect(Reflect.getMetadata('schoolGrantCapability', controller)).toEqual([
        ENROLMENT_CREATE_CAPABILITY,
      ]);
      for (const method of methods) {
        const handler: unknown = Reflect.get(controller.prototype, method);
        expect(handler).toBeInstanceOf(Function);
        if (typeof handler !== 'function') throw new Error(method);
        expect(Reflect.getMetadata('roles', handler)).toBeUndefined();
      }
    },
  );
});
