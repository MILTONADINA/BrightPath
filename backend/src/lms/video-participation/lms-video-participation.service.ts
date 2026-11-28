import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { attendanceEffectOfParticipation } from '../../common/graph-lms-video-provider-policy-helper';
import type { LmsVideoActor } from '../../integrations/lms-video-provider.helper';
import {
  LMS_VIDEO_PARTICIPATION_DEFAULT_LIMIT,
  LMS_VIDEO_PARTICIPATION_MAX_LIMIT,
  type LmsVideoParticipationPageDto,
  type LmsVideoParticipationQueryDto,
} from './lms-video-participation.dto';
import {
  LMS_VIDEO_SESSIONS_PER_LESSON_LIMIT,
  afterCursorWhere,
  decodeParticipationCursor,
  encodeParticipationCursor,
  lessonNotFound,
} from './lms-video-participation.helper';

/**
 * GET /lms/lessons/:id/participation (FR-003 / US-72.3). The actor was
 * admitted by LmsVideoCapabilityGuard for PARTICIPATION_READ in exactly one
 * school; every query here carries that tenant AND school plus the lesson.
 * Minimized projection, keyset pages of at most 100. Read-only: no attendance
 * dependency, and the only write is the READ audit row.
 */
@Injectable()
export class LmsVideoParticipationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    actor: LmsVideoActor,
    lessonId: string,
    query: LmsVideoParticipationQueryDto,
  ): Promise<LmsVideoParticipationPageDto> {
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: actor.organizationId,
    };
    const lesson = await this.prisma.lms_lessons.findFirst({
      where: { id: lessonId, ...scope },
      select: { id: true },
    });
    if (!lesson) throw lessonNotFound();

    const sessions = await this.prisma.lms_provider_sessions.findMany({
      where: { ...scope, lesson_id: lesson.id },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: LMS_VIDEO_SESSIONS_PER_LESSON_LIMIT,
    });
    const limit = Math.min(
      query.limit ?? LMS_VIDEO_PARTICIPATION_DEFAULT_LIMIT,
      LMS_VIDEO_PARTICIPATION_MAX_LIMIT,
    );
    const cursor = decodeParticipationCursor(query.after);
    const rows =
      sessions.length === 0
        ? []
        : await this.prisma.lms_participation_evidence.findMany({
            where: {
              ...scope,
              session_id: { in: sessions.map((s) => s.id) },
              ...afterCursorWhere(cursor),
            },
            orderBy: [{ occurred_at: 'asc' }, { id: 'asc' }],
            take: limit + 1,
            select: {
              id: true,
              participant_user_id: true,
              event_kind: true,
              occurred_at: true,
              correlation_state: true,
            },
          });
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    // The audit counts the rows this page releases, not the lesson's total.
    const releasedOnPage = page.length;

    // Presence times are PII: the access row must persist before release.
    await this.audit.logAwait({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'READ',
      resourceType: 'LmsParticipationEvidence',
      resourceId: lesson.id,
      schoolId: actor.organizationId,
      changes: { count: releasedOnPage },
    });

    return {
      items: page.map((row) => ({
        id: row.id,
        participant_user_id: row.participant_user_id,
        event_kind: row.event_kind === 'join' ? 'join' : 'leave',
        occurred_at: row.occurred_at.toISOString(),
        correlation_state:
          row.correlation_state === 'accepted'
            ? 'accepted'
            : 'participant_not_in_roster',
      })),
      next_cursor:
        rows.length > limit && last ? encodeParticipationCursor(last) : null,
      attendance_effect: attendanceEffectOfParticipation(),
    };
  }
}
