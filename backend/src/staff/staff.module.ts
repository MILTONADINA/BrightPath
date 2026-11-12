import { Module } from '@nestjs/common';
import { StaffService } from './staff.service';
import { StaffCoreService } from './staff-core.service';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { StaffAssignmentsService } from './staff-assignments.service';
import { StaffHodService } from './staff-hod.service';
import { StaffByUserService } from './staff-by-user.service';
import { StaffHomeroomService } from './staff-homeroom.service';
import { StaffController } from './staff.controller';
import { StaffAssignmentsController } from './staff-assignments.controller';
import { StaffHodController } from './staff-hod.controller';
import { StaffByUserController } from './staff-by-user.controller';
import { StaffHomeroomController } from './staff-homeroom.controller';
import { StaffSeatReservation } from './staff-seat-reservation.helper';
import { TenancyLifecycleModule } from '../tenancy-lifecycle/tenancy-lifecycle.module';

@Module({
  // FR-002: staff seats are held through QuotaReservationService.
  imports: [TenancyLifecycleModule],
  providers: [
    StaffService,
    StaffCoreService,
    StaffCoreCrudService,
    StaffAssignmentsService,
    StaffHodService,
    StaffByUserService,
    StaffHomeroomService,
    StaffSeatReservation,
  ],
  controllers: [
    // StaffHodController and StaffByUserController are registered first so
    // their static routes (e.g. /staff/hod-assignments, /staff/by-user/:id)
    // resolve before StaffController's catch-all `@Get(':id')`, which would
    // otherwise shadow them (400).
    StaffHodController,
    StaffByUserController,
    StaffController,
    StaffAssignmentsController,
    StaffHomeroomController,
  ],
  exports: [StaffService],
})
export class StaffModule {}
