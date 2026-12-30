import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { isCurrentParticipant } from '../video/lms-video-join.helper';
import type { LmsVideoLessonRosterSource } from '../../integrations/lms-video-webhook.helper';

/**
 * Feature 72 FR-003 / US-72.3 - the audience check for participation evidence
 * reuses the server-derived join audience (FR-002: current learner of the
 * lesson's class or its current teacher). A participant whose roster changed
 * after joining is labelled `participant_not_in_roster`; the evidence is still
 * retained and attendance is never touched either way.
 */
@Injectable()
export class ClassAudienceLmsVideoLessonRoster implements LmsVideoLessonRosterSource {
  constructor(private readonly prisma: PrismaService) {}

  async isCurrentParticipant(
    tenantId: string,
    organizationId: string,
    lessonId: string,
    participantUserId: string,
  ): Promise<boolean> {
    const lesson = await this.prisma.lms_lessons.findFirst({
      where: {
        id: lessonId,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      select: { class_id: true, subject_id: true },
    });
    if (!lesson) return false;
    return isCurrentParticipant(
      this.prisma,
      {
        tenantId,
        organizationId,
        classId: lesson.class_id,
        subjectId: lesson.subject_id,
      },
      participantUserId,
    );
  }
}
