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
import { LmsSubmissionsService } from './lms-submissions.service';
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
    LmsForumsController,
    LmsContentConfigController,
    LmsMaterialPublicationController,
    LmsMaterialContentController,
    LmsContentController,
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
    LmsSubmissionsService,
    LmsForumsService,
    LmsContentConfigService,
    LmsMaterialPublicationService,
    LmsMaterialDraftService,
    LmsMaterialContentService,
    LmsContentPolicyService,
    LmsForumLifecycleService,
    LmsForumTopicService,
    { provide: LMS_FORUM_GRANTS, useValue: LMS_FORUM_CAPABILITY_GRANTS },
    FilesStorageService,
  ],
  exports: [],
})
export class LmsModule {}
