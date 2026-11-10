import { Module } from '@nestjs/common';
import { LmsController } from './lms.controller';
import { LmsMaterialsController } from './lms-materials.controller';
import { LmsMaterialsWriteController } from './lms-materials-write.controller';
import { MaterialProgressController } from './material-progress.controller';
import { MaterialProgressService } from './material-progress.service';
import { LmsMaterialsQueryService } from './lms-materials-query.service';
import { LmsAssignmentsController } from './lms-assignments.controller';
import { LmsAssignmentsService } from './lms-assignments.service';
import { LmsReadsController } from './lms-reads.controller';
import { LmsReadsService } from './lms-reads.service';
import { LmsMaterialsCreateController } from './lms-materials-create.controller';
import { LmsMaterialsCreateService } from './lms-materials-create.service';
import { LmsSubmissionsController } from './lms-submissions.controller';
import { LmsAssignmentModelController } from './lms-assignment-model.controller';
import { LmsAssignmentAuditController } from './lms-assignment-audit.controller';
import { LmsAssignmentPublishService } from './lms-assignment-publish.service';
import { LmsAssignmentExtensionService } from './lms-assignment-extension.service';
import { LmsAssignmentAuditService } from './lms-assignment-audit.service';
import { LmsLatenessConsequenceService } from './lms-lateness-consequence.service';
import { LmsAttemptSubmitService } from './lms-attempt-submit.service';
import { LmsAttemptLifecycleService } from './lms-attempt-lifecycle.service';
import { LmsAttemptWithdrawService } from './lms-attempt-withdraw.service';
import { LmsCapabilityGuard } from './lms-capability.guard';
import {
  DenyAllLmsCapabilityGrants,
  LMS_CAPABILITY_GRANT_SOURCE,
} from '../common/capabilities/lms-assignment-model.capabilities';
import {
  LMS_ASSIGNMENT_FILE_PROFILE,
  LMS_FILE_PROFILE_DISABLED,
} from './lms-assignment-file-profile';
import { LmsForumsController } from './lms-forums.controller';
import { LmsForumsService } from './lms-forums.service';
import { PrismaModule } from '../prisma/prisma.module';
import { FilesStorageService } from '../files/files-storage.service';

@Module({
  imports: [PrismaModule],
  controllers: [
    LmsController,
    LmsMaterialsController,
    LmsMaterialsWriteController,
    MaterialProgressController,
    LmsAssignmentsController,
    LmsReadsController,
    LmsMaterialsCreateController,
    LmsSubmissionsController,
    LmsAssignmentModelController,
    LmsAssignmentAuditController,
    LmsForumsController,
  ],
  providers: [
    MaterialProgressService,
    LmsMaterialsQueryService,
    LmsAssignmentsService,
    LmsReadsService,
    LmsMaterialsCreateService,
    LmsAssignmentPublishService,
    LmsAssignmentExtensionService,
    LmsAssignmentAuditService,
    LmsLatenessConsequenceService,
    LmsAttemptSubmitService,
    LmsAttemptLifecycleService,
    LmsAttemptWithdrawService,
    LmsCapabilityGuard,
    // Deny-by-default: no capability grant exists until OWNER-GRANT-001 is decided.
    {
      provide: LMS_CAPABILITY_GRANT_SOURCE,
      useClass: DenyAllLmsCapabilityGrants,
    },
    // Files are disabled in the first-school profile (OWNER-FILE-001).
    {
      provide: LMS_ASSIGNMENT_FILE_PROFILE,
      useValue: LMS_FILE_PROFILE_DISABLED,
    },
    LmsForumsService,
    FilesStorageService,
  ],
  exports: [],
})
export class LmsModule {}
