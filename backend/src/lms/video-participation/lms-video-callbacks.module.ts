import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AuditModule } from '../../audit/audit.module';
import { LmsVideoWebhookController } from '../../integrations/lms-video-webhook.controller';
import { LmsVideoWebhookService } from '../../integrations/lms-video-webhook.service';
import { LmsVideoCapabilityGuard } from '../../integrations/lms-video-provider.helper';
import {
  LMS_VIDEO_CALLBACK_ACCOUNTS,
  LMS_VIDEO_LESSON_ROSTER,
  LmsVideoCallbackAccountThrottlerGuard,
  NoCustodyLmsVideoCallbackAccounts,
} from '../../integrations/lms-video-webhook.helper';
import { ClassAudienceLmsVideoLessonRoster } from './lms-video-lesson-roster.adapter';
import { LmsVideoParticipationController } from './lms-video-participation.controller';
import { LmsVideoParticipationService } from './lms-video-participation.service';

/**
 * Feature 72 FR-003 / US-72.3: provider participation callbacks and the staff
 * participation-evidence read.
 * - LMS_VIDEO_CALLBACK_ACCOUNTS is bound to the no-custody default
 *   (BPB-PROVIDER-CUSTODY not built), so every callback is rejected with the
 *   identical 401 until the reviewed custody adapter replaces it;
 * - LMS_VIDEO_LESSON_ROSTER reuses the FR-002 class audience;
 * - the read is admitted by LmsVideoCapabilityGuard, whose grants are empty
 *   until OWNER-GRANT-001.
 * Registered in AppModule by the integrator (wiring.md).
 */
@Module({
  imports: [PrismaModule, AuditModule],
  controllers: [LmsVideoWebhookController, LmsVideoParticipationController],
  providers: [
    LmsVideoWebhookService,
    LmsVideoParticipationService,
    LmsVideoCallbackAccountThrottlerGuard,
    LmsVideoCapabilityGuard,
    {
      provide: LMS_VIDEO_CALLBACK_ACCOUNTS,
      useClass: NoCustodyLmsVideoCallbackAccounts,
    },
    {
      provide: LMS_VIDEO_LESSON_ROSTER,
      useClass: ClassAudienceLmsVideoLessonRoster,
    },
  ],
  exports: [LmsVideoWebhookService],
})
export class LmsVideoCallbacksModule {}
