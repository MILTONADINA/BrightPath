import { Inject, Injectable, Logger } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import {
  VIDEO_PROVIDER_ADAPTER,
  type VideoProviderAdapter,
} from '../../integrations/video-adapters/video-provider.adapter';
import { LmsVideoWebhookService } from '../../integrations/lms-video-webhook.service';
import { PrismaService } from '../../prisma/prisma.service';
import type * as D from './dto/lms-video-lessons.dto';
import * as L from './lms-video-lessons.helper';
import {
  joinVideoLesson,
  listVideoLessons,
} from './lms-video-lessons-access.helper';
import {
  scheduleVideoLesson,
  type LmsVideoLessonDeps,
} from './lms-video-lessons-schedule.helper';

/** FR-002 / US-72.2: one provider room per lesson version; personal joins only. */
@Injectable()
export class LmsVideoLessonsService {
  private readonly logger = new Logger(LmsVideoLessonsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(VIDEO_PROVIDER_ADAPTER)
    private readonly adapter: VideoProviderAdapter,
    private readonly callbacks: LmsVideoWebhookService,
  ) {}

  private deps(): LmsVideoLessonDeps {
    return {
      prisma: this.prisma,
      audit: this.audit,
      adapter: this.adapter,
      callbacks: this.callbacks,
      logger: this.logger,
    };
  }

  async schedule(
    actor: L.LmsVideoActor,
    idempotencyKey: string,
    dto: D.LmsVideoLessonsScheduleDto,
  ): Promise<D.LmsVideoLessonsLessonResponseDto> {
    return scheduleVideoLesson(this.deps(), actor, idempotencyKey, dto);
  }

  async list(
    actor: L.LmsVideoActor,
    query: D.LmsVideoLessonsListQueryDto,
  ): Promise<D.LmsVideoLessonsPageResponseDto> {
    return listVideoLessons(this.deps(), actor, query);
  }

  async join(
    actor: L.LmsVideoActor,
    lessonId: string,
    dto: D.LmsVideoLessonsJoinDto,
  ): Promise<D.LmsVideoLessonsJoinHandoffResponseDto> {
    return joinVideoLesson(this.deps(), actor, lessonId, dto);
  }
}
