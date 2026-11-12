import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { SandboxVideoProviderAdapter } from '../../integrations/video-adapters/sandbox-video-provider.adapter';
import { VIDEO_PROVIDER_ADAPTER } from '../../integrations/video-adapters/video-provider.adapter';
import { LmsVideoCallbacksModule } from '../video-participation/lms-video-callbacks.module';
import { LmsVideoLessonsController } from './lms-video-lessons.controller';
import {
  LmsVideoIdempotencyKeyGuard,
  LmsVideoOperationGuard,
} from './lms-video-lessons.helper';
import { LmsVideoLessonsService } from './lms-video-lessons.service';

/**
 * BPB-LMS-VIDEO-PROVIDER FR-002 / US-72.2. Release 1 selects no provider
 * (OWNER-PROVIDER-001 option A): the only adapter bound is the sandbox test
 * double, and the release profile lists no video operation, so every route
 * denies before any domain read. AuditService comes from the global AuditModule.
 * LmsVideoCallbacksModule supplies LmsVideoWebhookService so the reconcile path
 * releases callbacks held for a just-reconciled session (FR-003 / US-72.3); it
 * does not import this module, so no forwardRef is needed.
 */
@Module({
  imports: [PrismaModule, LmsVideoCallbacksModule],
  controllers: [LmsVideoLessonsController],
  providers: [
    LmsVideoLessonsService,
    LmsVideoOperationGuard,
    LmsVideoIdempotencyKeyGuard,
    { provide: VIDEO_PROVIDER_ADAPTER, useClass: SandboxVideoProviderAdapter },
  ],
})
export class LmsVideoLessonsModule {}
