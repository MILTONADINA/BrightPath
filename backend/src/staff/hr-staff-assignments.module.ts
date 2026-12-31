import { Module } from '@nestjs/common';
import {
  BoardingAssignmentsModule,
  assignmentProvider,
} from '../boarding/boarding-assignments.module';
import { PrismaModule } from '../prisma/prisma.module';
import { HrStaffAssignmentsController } from './hr-staff-assignments.controller';
import { HrStaffAssignmentsService } from './hr-staff-assignments.service';

/** J164. The application reaches it through WaveC2WiringModule. Until
 * `employment.assignments` is on the closed family list, its two routes refuse
 * with APPROVER_FAMILY_UNKNOWN.
 */
@Module({
  imports: [PrismaModule, BoardingAssignmentsModule],
  controllers: [HrStaffAssignmentsController],
  providers: [assignmentProvider(HrStaffAssignmentsService)],
  exports: [HrStaffAssignmentsService],
})
export class HrStaffAssignmentsModule {}
