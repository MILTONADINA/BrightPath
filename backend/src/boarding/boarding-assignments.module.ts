import { Module, type Type } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { familyControllersInBuild } from '../common/department-family-release.helper';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  ASSIGNMENT_APPROVER,
  type AssignmentApproverPort,
} from './assignment-approver.port';
import { AssignmentHistoryService } from './assignment-history.service';
import { AssignmentNamedApprover } from './assignment-named-approver.adapter';
import { BoardingAssignmentOptionsController } from './boarding-assignment-options.controller';
import { BoardingPlacementAssignmentsController } from './boarding-placement-assignments.controller';
import { BoardingPlacementAssignmentsService } from './boarding-placement-assignments.service';
import { BoardingWelfareAssignmentsController } from './boarding-welfare-assignments.controller';
import { BoardingWelfareAssignmentsService } from './boarding-welfare-assignments.service';

/** Each lifecycle service takes the database and the school-named approver port. */
export function assignmentProvider<T>(
  Service: new (prisma: PrismaService, approvers: AssignmentApproverPort) => T,
) {
  return {
    provide: Service as Type<T>,
    inject: [PrismaService, ASSIGNMENT_APPROVER],
    useFactory: (prisma: PrismaService, approvers: AssignmentApproverPort) =>
      new Service(prisma, approvers),
  };
}

/** Same family boundary as BOARDING_CONTROLLERS in boarding.module.ts. */
export const BOARDING_ASSIGNMENT_CONTROLLERS = familyControllersInBuild(
  'BP-DEPT-BOARDING-001',
  [
    BoardingWelfareAssignmentsController,
    BoardingPlacementAssignmentsController,
    BoardingAssignmentOptionsController,
  ],
);

/**
 * J122/J123. The application reaches it through WaveC2WiringModule.
 * ASSIGNMENT_APPROVER is the school-named approver adapter; it reads the
 * request, so these services are resolved per request.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [...BOARDING_ASSIGNMENT_CONTROLLERS],
  providers: [
    AssignmentNamedApprover,
    { provide: ASSIGNMENT_APPROVER, useExisting: AssignmentNamedApprover },
    assignmentProvider(BoardingWelfareAssignmentsService),
    assignmentProvider(BoardingPlacementAssignmentsService),
    assignmentProvider(AssignmentHistoryService),
  ],
  exports: [
    ASSIGNMENT_APPROVER,
    AssignmentHistoryService,
    BoardingWelfareAssignmentsService,
    BoardingPlacementAssignmentsService,
  ],
})
export class BoardingAssignmentsModule {}
