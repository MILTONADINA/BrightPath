import { Module } from '@nestjs/common';
import { StaffService } from './staff.service';
import { StaffCoreService } from './staff-core.service';
import { StaffAssignmentsService } from './staff-assignments.service';
import { StaffController } from './staff.controller';

@Module({
  providers: [StaffService, StaffCoreService, StaffAssignmentsService],
  controllers: [StaffController],
})
export class StaffModule {}
