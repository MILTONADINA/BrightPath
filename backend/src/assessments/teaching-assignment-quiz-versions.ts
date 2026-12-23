import { Injectable } from '@nestjs/common';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import type {
  LmsQuizAnchorRef,
  LmsQuizAuthorityVersionPort,
} from './lms-quiz-model-ports';

/**
 * The creator's assignment version a quiz stores (feature 71): the moment the
 * caller's live teaching assignment of the exact class and subject last
 * changed, in seconds. No assignment, or one never stamped, has no version and
 * authoring is refused. A learner relationship has no source here yet.
 */
@Injectable()
export class TeachingAssignmentQuizVersions implements LmsQuizAuthorityVersionPort {
  constructor(private readonly prisma: PrismaService) {}

  async creatorAssignmentVersion(
    tenantId: string,
    organizationId: string,
    userId: string,
    anchor: LmsQuizAnchorRef,
  ): Promise<number | null> {
    if (!tenantId || !organizationId || !userId) return null;
    const today = await startOfTenantLocalDay(this.prisma, tenantId);
    const row = await this.prisma.class_subjects.findFirst({
      where: {
        tenant_id: tenantId,
        teacher_id: userId,
        subject_id: anchor.subjectId,
        class_sections: {
          class_id: anchor.classId,
          classes: { tenant_id: tenantId, organization_id: organizationId },
        },
        OR: [{ effective_to: null }, { effective_to: { gte: today } }],
      },
      orderBy: { updated_at: 'desc' },
      select: { updated_at: true },
    });
    return row?.updated_at ? Math.floor(row.updated_at.getTime() / 1000) : null;
  }

  learnerRelationshipVersion(): Promise<number | null> {
    return Promise.resolve(null);
  }
}
