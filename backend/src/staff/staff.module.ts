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
import { EmploymentRelationshipsController } from './employment-relationships.controller';
import { EmploymentRelationshipsBoundaryController } from './employment-relationships-boundary.controller';
import { EmploymentRelationshipsTermsService } from './employment-relationships-terms.service';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import { EmploymentRelationshipsLinkageService } from './employment-relationships-linkage.service';
import { EmploymentRelationshipsDuplicatesService } from './employment-relationships-duplicates.service';
import { EmploymentRelationshipsLinkageController } from './employment-relationships-linkage.controller';
import { StaffV1DataClassProfileBinder } from './staff-v1-data-class.helper';

@Module({
  providers: [
    StaffService,
    StaffCoreService,
    StaffCoreCrudService,
    StaffAssignmentsService,
    StaffHodService,
    StaffByUserService,
    StaffHomeroomService,
    EmploymentRelationshipsTermsService,
    EmploymentRelationshipsReadService,
    EmploymentRelationshipsExitService,
    EmploymentRelationshipsLinkageService,
    EmploymentRelationshipsDuplicatesService,
    // FR-017: binds the staff data-class profile token for the DTO validator.
    // No provider for STAFF_DATA_CLASS_PROFILE is registered, so the
    // allowlist stays at the fail-closed core floor.
    StaffV1DataClassProfileBinder,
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
    EmploymentRelationshipsController,
    EmploymentRelationshipsBoundaryController,
    EmploymentRelationshipsLinkageController,
  ],
  exports: [StaffService],
})
export class StaffModule {}
