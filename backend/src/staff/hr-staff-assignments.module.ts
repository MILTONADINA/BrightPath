import { Module } from '@nestjs/common';
import {
  BoardingAssignmentsModule,
  assignmentProvider,
} from '../boarding/boarding-assignments.module';
import { PrismaModule } from '../prisma/prisma.module';
import { HrStaffAssignmentsController } from './hr-staff-assignments.controller';
import { HrStaffAssignmentsService } from './hr-staff-assignments.service';

/** J164. Not imported by the application: its owner mounts it. */
@Module({
  imports: [PrismaModule, BoardingAssignmentsModule],
  controllers: [HrStaffAssignmentsController],
  providers: [assignmentProvider(HrStaffAssignmentsService)],
  exports: [HrStaffAssignmentsService],
})
export class HrStaffAssignmentsModule {}
