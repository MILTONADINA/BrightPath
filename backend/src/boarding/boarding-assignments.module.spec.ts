import { Test } from '@nestjs/testing';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { HrStaffAssignmentsModule } from '../staff/hr-staff-assignments.module';
import { HrStaffAssignmentsService } from '../staff/hr-staff-assignments.service';
import {
  ASSIGNMENT_APPROVER,
  RefusingAssignmentApprover,
} from './assignment-approver.port';
import { AssignmentHistoryService } from './assignment-history.service';
import { BoardingAssignmentsModule } from './boarding-assignments.module';
import { BoardingPlacementAssignmentsService } from './boarding-placement-assignments.service';
import { BoardingWelfareAssignmentsService } from './boarding-welfare-assignments.service';

/** The mountable unit: an owner imports these two modules and nothing else. */
describe('assignment modules', () => {
  it('resolve every service from Nest DI with the refusing approver as the default binding', async () => {
    const prisma = {
      organizations: { findFirst: jest.fn().mockResolvedValue({ id: 's' }) },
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
    expect(module.get(ASSIGNMENT_APPROVER)).toBeInstanceOf(
      RefusingAssignmentApprover,
    );
    for (const service of [
      BoardingWelfareAssignmentsService,
      BoardingPlacementAssignmentsService,
      HrStaffAssignmentsService,
    ]) {
      expect(module.get(service, { strict: false })).toBeInstanceOf(service);
    }
    await expect(
      module.get(AssignmentHistoryService, { strict: false }).list(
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
