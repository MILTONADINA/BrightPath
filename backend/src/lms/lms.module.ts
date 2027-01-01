import { Module } from '@nestjs/common';
import { LmsGovernanceModule } from './governance/lms-governance.module';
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
import { LmsAssignmentModelCapabilityGuard } from './lms-assignment-model-capability.guard';
import { LMS_CAPABILITY_GRANT_SOURCE } from '../common/capabilities/lms-assignment-model.capabilities';
import {
  LMS_ASSIGNMENT_FILE_PROFILE,
  LMS_FILE_PROFILE_DISABLED,
} from './lms-assignment-file-profile';
import { LmsForumsController } from './lms-forums.controller';
import { LmsForumsService } from './lms-forums.service';
import { LmsContentConfigController } from './lms-content-config.controller';
import { LmsContentConfigService } from './lms-content-config.service';
import { LmsMaterialContentController } from './lms-material-content.controller';
import { LmsMaterialContentService } from './lms-material-content.service';
import { LmsMaterialPublicationController } from './lms-material-publication.controller';
import { LmsMaterialPublicationService } from './lms-material-publication.service';
import { LmsMaterialDraftService } from './lms-material-draft.service';
import { LmsContentController } from './lms-content.controller';
import { LmsContentPolicyService } from './lms-content-policy.service';
import { LmsDiscussionUnlockingController } from './lms-discussion-unlocking.controller';
import { LmsDiscussionThreadController } from './lms-discussion-thread.controller';
import { LmsDiscussionCurationController } from './lms-discussion-curation.controller';
import { LmsDiscussionTopicsController } from './lms-discussion-topics.controller';
import { LmsDiscussionTopicsReadService } from './lms-discussion-topics-read.service';
import { LmsUnlockingController } from './lms-unlocking.controller';
import { LmsUnlockingReadController } from './lms-unlocking-read.controller';
import { LmsUnlockingReadService } from './lms-unlocking-read.service';
import { LmsDiscussionCapabilityService } from './lms-discussion-capability.service';
import { LmsDiscussionCapabilityGuard } from './lms-discussion-capability.guard';
import { LmsDiscussionTransitionEngine } from './lms-discussion-transition.engine';
import { LMS_DISCUSSION_CONTRIBUTIONS } from './lms-discussion-contribution.port';
import { LmsDiscussionLegacyContributionAdapter } from './lms-discussion-legacy-contribution.adapter';
import { LmsDiscussionModerationService } from './lms-discussion-moderation.service';
import { LmsDiscussionSafeguardingService } from './lms-discussion-safeguarding.service';
import { LmsDiscussionAppealService } from './lms-discussion-appeal.service';
import { LmsDiscussionCurationService } from './lms-discussion-curation.service';
import { LmsDiscussionPublishService } from './lms-discussion-publish.service';
import { LmsDiscussionReplyService } from './lms-discussion-reply.service';
import { LmsDiscussionReadService } from './lms-discussion-read.service';
import { LmsDiscussionRetentionService } from './lms-discussion-retention.service';
import { LmsUnlockingGraphService } from './lms-unlocking-graph.service';
import { LmsUnlockingStateService } from './lms-unlocking-state.service';
import { LmsDiscussionBlockService } from './lms-discussion-block.service';
import { LmsDiscussionCorrectService } from './lms-discussion-correct.service';
import { LmsDiscussionLockService } from './lms-discussion-lock.service';
import { LmsUnlockingOverrideService } from './lms-unlocking-override.service';
import { LmsForumsLegacyBridge } from './lms-forums-legacy-bridge.helper';
import {
  LMS_SEQUENTIAL_UNLOCKING_ENABLEMENT,
  LmsNoApprovedSequentialUnlockingEnablement,
  LmsUnlockingEnablementGuard,
} from './lms-unlocking-enablement.guard';
import { LmsForumLifecycleController } from './lms-forum-lifecycle.controller';
import { LmsForumLifecycleService } from './lms-forum-lifecycle.service';
import { LmsForumModerationController } from './lms-forum-moderation.controller';
import { LmsForumTopicController } from './lms-forum-topic.controller';
import { LmsForumTopicModerationController } from './lms-forum-topic-moderation.controller';
import { LmsForumReplyController } from './lms-forum-reply.controller';
import { LmsForumTopicService } from './lms-forum-topic.service';
import {
  LMS_FORUM_CAPABILITY_GRANTS,
  LMS_FORUM_GRANTS,
} from '../common/capabilities/lms-forum.capabilities';
import { PrismaModule } from '../prisma/prisma.module';
import { AssignmentsModule } from '../assignments/assignments.module';
import { FilesStorageService } from '../files/files-storage.service';
import { NamedLmsAssignmentGrants } from './named-lms-assignment-grants';
import { LmsPolicyModule } from './policy/lms-policy.module';
import { LmsAccessGrantsModule } from './access-grants/lms-access-grants.module';
import { LmsEvidenceModule } from './evidence/lms-evidence.module';
import { LmsGovernedRecordsModule } from './governed-records/lms-governed-records.module';

@Module({
  imports: [
    PrismaModule,
    AssignmentsModule,
    LmsGovernanceModule,
    LmsPolicyModule,
    LmsAccessGrantsModule,
    LmsEvidenceModule,
    LmsGovernedRecordsModule,
  ],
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
    LmsContentConfigController,
    LmsMaterialPublicationController,
    LmsMaterialContentController,
    LmsContentController,
    LmsDiscussionUnlockingController,
    LmsDiscussionThreadController,
    LmsDiscussionCurationController,
    LmsDiscussionTopicsController,
    LmsUnlockingController,
    LmsUnlockingReadController,
    LmsForumLifecycleController,
    LmsForumModerationController,
    LmsForumTopicController,
    LmsForumTopicModerationController,
    LmsForumReplyController,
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
    LmsAssignmentModelCapabilityGuard,
    // Deny-by-default: no capability grant exists until OWNER-GRANT-001 is decided.
    {
      provide: LMS_CAPABILITY_GRANT_SOURCE,
      useClass: NamedLmsAssignmentGrants,
    },
    // Files are disabled in the first-school profile (OWNER-FILE-001).
    {
      provide: LMS_ASSIGNMENT_FILE_PROFILE,
      useValue: LMS_FILE_PROFILE_DISABLED,
    },
    LmsForumsService,
    LmsContentConfigService,
    LmsMaterialPublicationService,
    LmsMaterialDraftService,
    LmsMaterialContentService,
    LmsContentPolicyService,
    LmsDiscussionCapabilityService,
    LmsDiscussionCapabilityGuard,
    LmsDiscussionTransitionEngine,
    {
      provide: LMS_DISCUSSION_CONTRIBUTIONS,
      useClass: LmsDiscussionLegacyContributionAdapter,
    },
    LmsDiscussionModerationService,
    LmsDiscussionSafeguardingService,
    LmsDiscussionAppealService,
    LmsDiscussionCurationService,
    LmsDiscussionPublishService,
    LmsDiscussionReplyService,
    LmsDiscussionReadService,
    LmsDiscussionTopicsReadService,
    LmsDiscussionRetentionService,
    LmsUnlockingGraphService,
    LmsUnlockingStateService,
    LmsUnlockingReadService,
    LmsDiscussionBlockService,
    LmsDiscussionCorrectService,
    LmsDiscussionLockService,
    LmsUnlockingOverrideService,
    LmsForumsLegacyBridge,
    {
      provide: LMS_SEQUENTIAL_UNLOCKING_ENABLEMENT,
      useClass: LmsNoApprovedSequentialUnlockingEnablement,
    },
    LmsUnlockingEnablementGuard,
    LmsForumLifecycleService,
    LmsForumTopicService,
    { provide: LMS_FORUM_GRANTS, useValue: LMS_FORUM_CAPABILITY_GRANTS },
    FilesStorageService,
  ],
  exports: [],
})
export class LmsModule {}
