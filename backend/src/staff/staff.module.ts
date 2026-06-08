import { Module } from '@nestjs/common';
import { StaffService } from './staff.service';
import { StaffCoreService } from './staff-core.service';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { StaffAssignmentsService } from './staff-assignments.service';
import { StaffHodService } from './staff-hod.service';
import { StaffController } from './staff.controller';
import { StaffAssignmentsController } from './staff-assignments.controller';
import { StaffHodController } from './staff-hod.controller';

@Module({
  providers: [
    StaffService,
    StaffCoreService,
    StaffCoreCrudService,
    StaffAssignmentsService,
    StaffHodService,
  ],
  controllers: [
    // StaffHodController is registered first so its static routes
    // (e.g. /staff/hod-assignments) resolve before StaffController's
    // catch-all `@Get(':id')`, which would otherwise shadow them (400).
    StaffHodController,
    StaffController,
    StaffAssignmentsController,
  ],
})
export class StaffModule {}
