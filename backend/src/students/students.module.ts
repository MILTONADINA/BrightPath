import { Module } from '@nestjs/common';
import { StudentsService } from './students.service';
import { StudentsCoreService } from './students-core.service';
import { StudentsCreateHelpersService } from './students-create-helpers.service';
import { StudentsMutationsService } from './students-mutations.service';
import { StudentsProfileService } from './students-profile.service';
import { ChildConsentPolicyService } from './child-consent-policy.service';
import { ChildConsentPolicyController } from './child-consent-policy.controller';
import { StudentsController } from './students.controller';
import { StudentsProfileController } from './students-profile.controller';
import { StudentsByProfileController } from './students-by-profile.controller';
import { MedicalRecordsEncryptionService } from '../medical-records/medical-records-encryption.service';

@Module({
  providers: [
    StudentsService,
    StudentsCoreService,
    StudentsCreateHelpersService,
    StudentsMutationsService,
    StudentsProfileService,
    ChildConsentPolicyService,
    MedicalRecordsEncryptionService,
  ],
  controllers: [
    StudentsController,
    StudentsProfileController,
    StudentsByProfileController,
    ChildConsentPolicyController,
  ],
  exports: [StudentsService],
})
export class StudentsModule {}
