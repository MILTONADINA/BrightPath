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
import { StudentsLearnerBatchService } from './students-learner-batch.service';
import { StudentsLearnerBatchController } from './students-learner-batch.controller';

@Module({
  imports: [GuardiansModule, EntitlementsModule],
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
    StudentsLearnerBatchService,
    MedicalRecordsEncryptionService,
  ],
  controllers: [
    // Register this literal GET before StudentsController's catch-all
    // @Get(':id'), or Express captures "child-consent-policy" as an id and the
    // UUID pipe returns 400 before the policy handler can run.
    ChildConsentPolicyController,
    StudentsProvisionedAccountController,
    StudentsImportRowController,
    StudentsLearnerBatchController,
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
  exports: [StudentsService, StudentsImportRowService],
})
export class StudentsModule {}
