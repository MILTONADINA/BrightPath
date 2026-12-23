import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { HrStaffAssignmentsModule } from '../staff/hr-staff-assignments.module';
import { HrStaffAssignmentsService } from '../staff/hr-staff-assignments.service';
import { ASSIGNMENT_APPROVER } from './assignment-approver.port';
import { AssignmentHistoryService } from './assignment-history.service';
import { AssignmentNamedApprover } from './assignment-named-approver.adapter';
import { BoardingAssignmentsModule } from './boarding-assignments.module';
import { BoardingPlacementAssignmentsService } from './boarding-placement-assignments.service';
import { BoardingWelfareAssignmentsService } from './boarding-welfare-assignments.service';

// JOIN: employment.assignments is listed by approver-grants round 4. Delete this
// mock when that list is on the branch.
jest.mock('../approver-grants/approver-families', () => ({
  APPROVER_FAMILIES: ['employment.assignments'],
  APPROVER_OPERATION_PREFIX: 'school.named_approver.',
  approverOperation: (family: string) => `school.named_approver.${family}`,
}));

/** The mountable unit: an owner imports these two modules and nothing else. */
describe('assignment modules', () => {
  it('resolve every service from Nest DI with the school-named approver adapter bound', async () => {
    // Nobody is named: the school exists and holds no nomination.
    const prisma = {
      organizations: { findFirst: jest.fn().mockResolvedValue({ id: 's' }) },
      profiles: {
        findFirst: jest.fn().mockResolvedValue({ id: 'a' }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      access_grants: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest
        .fn()
        .mockResolvedValue([{ epoch_ms: 0, isolation: 'read committed' }]),
    };
    const module = await Test.createTestingModule({
      imports: [
        PrismaModule,
        BoardingAssignmentsModule,
        HrStaffAssignmentsModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    const contextId = ContextIdFactory.create();
    module.registerRequestByContextId({ user: { tenant_id: 't' } }, contextId);
    const options = { strict: false };
    expect(
      await module.resolve(ASSIGNMENT_APPROVER, contextId, options),
    ).toBeInstanceOf(AssignmentNamedApprover);
    for (const service of [
      BoardingWelfareAssignmentsService,
      BoardingPlacementAssignmentsService,
      HrStaffAssignmentsService,
    ]) {
      expect(await module.resolve(service, contextId, options)).toBeInstanceOf(
        service,
      );
    }
    const history = await module.resolve(
      AssignmentHistoryService,
      contextId,
      options,
    );
    await expect(
      history.list(
        {
          tenantId: 't',
          schoolId: 's',
          actorId: 'a',
          scope: { tenantWide: true, organizationIds: [] },
        },
        'employment.assignments',
        { limit: 25 },
      ),
    ).rejects.toMatchObject({
      response: { code: 'ASSIGNMENT_NAMED_APPROVER_REQUIRED' },
    });
    await module.close();
  });
});
