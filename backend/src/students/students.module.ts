import { StudentsPickerController } from './students-picker.controller';
import { StudentsPickerService } from './students-picker.service';
import { Module } from '@nestjs/common';
import { StudentsService } from './students.service';
import { StudentsCreateWithProfileService } from './students-create-with-profile.service';
import { StudentsCreateWithProfileController } from './students-create-with-profile.controller';
import { GuardiansModule } from '../guardians/guardians.module';
import { StudentsCoreService } from './students-core.service';
import { StudentsCreateHelpersService } from './students-create-helpers.service';
import { StudentsMutationsService } from './students-mutations.service';
import { StudentsProfileService } from './students-profile.service';
import { ChildConsentPolicyService } from './child-consent-policy.service';
import { ChildConsentPolicyController } from './child-consent-policy.controller';
import { StudentsController } from './students.controller';
import { StudentsLifecycleController } from './students-lifecycle.controller';
import { StudentsProfileController } from './students-profile.controller';
import { StudentsRecordsController } from './students-records.controller';
import { StudentsBulkImportController } from './students-bulk-import.controller';
import { StudentsByProfileController } from './students-by-profile.controller';
import { StudentsTranscriptController } from './students-transcript.controller';
import { StudentsTranscriptService } from './students-transcript.service';
import { StudentsEnrollOpsController } from './students-enroll-ops.controller';
import { StudentsEnrollOpsService } from './students-enroll-ops.service';
import { StudentsPagesController } from './students-pages.controller';
import { StudentsPagesService } from './students-pages.service';
import { MedicalRecordsEncryptionService } from '../medical-records/medical-records-encryption.service';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { StudentsProvisionedAccountService } from './students-provisioned-account.service';
import { StudentsProvisionedAccountController } from './students-provisioned-account.controller';
import { StudentsImportRowService } from './students-import-row.service';
import { StudentsImportRowController } from './students-import-row.controller';
import { StudentSeatReservation } from './student-seat-reservation.helper';
import { TenancyLifecycleModule } from '../tenancy-lifecycle/tenancy-lifecycle.module';
import { CounselingAuthorityModule } from '../counseling/counseling-authority.module';
import { LearnerRecordsModule } from './learner-records/learner-records.module';

@Module({
  // FR-002: the canonical student sink holds seats through
  // QuotaReservationService, exported by TenancyLifecycleModule (which imports
  // neither students nor staff, so no forwardRef is needed).
  // CounselingAuthorityModule (FR-007) supplies the counseling capability
  // source and assignment predicate; it registers no controller.
  imports: [
    GuardiansModule,
    EntitlementsModule,
    TenancyLifecycleModule,
    CounselingAuthorityModule,
    // Feature 03 FR-014: binds the governed reader into the record lists.
    LearnerRecordsModule,
  ],
  providers: [
    StudentsService,
    StudentsCreateWithProfileService,
    StudentsCoreService,
    StudentsCreateHelpersService,
    StudentsMutationsService,
    StudentsProfileService,
    StudentsTranscriptService,
    StudentsEnrollOpsService,
    StudentsPagesService,
    ChildConsentPolicyService,
    StudentsProvisionedAccountService,
    StudentsImportRowService,
    StudentSeatReservation,
    MedicalRecordsEncryptionService,
    StudentsPickerService,
  ],
  controllers: [
    // Register this literal GET before StudentsController's catch-all
    // @Get(':id'), or Express captures "child-consent-policy" as an id and the
    // UUID pipe returns 400 before the policy handler can run.
    ChildConsentPolicyController,
    // Also a literal GET: before StudentsController's @Get(':id').
    StudentsPickerController,
    StudentsProvisionedAccountController,
    StudentsImportRowController,
    StudentsCreateWithProfileController,
    StudentsController,
    StudentsLifecycleController,
    StudentsProfileController,
    StudentsRecordsController,
    StudentsBulkImportController,
    StudentsByProfileController,
    StudentsTranscriptController,
    StudentsEnrollOpsController,
    StudentsPagesController,
  ],
  // ChildConsentPolicyService and StudentSeatReservation are the canonical
  // student-sink gates; BP-LEARNER-ONBOARD-001 creates learners through them.
  exports: [
    StudentsService,
    StudentsImportRowService,
    ChildConsentPolicyService,
    StudentSeatReservation,
  ],
})
export class StudentsModule {}
