import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import { runAcademicIntentOnce } from './academic-publication-intent.helper';
import {
  loadSignedAcademicPolicy,
  requiredText,
} from './academic-publication-policy.helper';
import {
  appendGradeCorrection,
  parseCorrectedValue,
} from './grade-correction.helper';
import {
  loadScopedVersion,
  recordGradeConflict,
  loadLatestVersion,
} from './grade-version-store.helper';
import { loadVersionView } from './grade-version-view.helper';
import { AcademicPublicationCorrectGradeDto } from './dto/academic-publication-grade-publication.dto';
import { DomainException, ErrorCode } from '../common/errors';

/**
 * Appends one reasoned correction of a published grade as a linked version
 * (BP-GRADE-CORRECT-001, FR-010, FR-014). The prior published value stays
 * immutable history (enforced by the grade_versions no-update/no-delete
 * trigger); re-publication follows the configured approval path.
 */
@Injectable()
export class GradeCorrectionService {
  constructor(private readonly prisma: PrismaService) {}

  async correct(
    actor: AcademicActor,
    versionId: string,
    dto: AcademicPublicationCorrectGradeDto,
  ) {
    await loadSignedAcademicPolicy(this.prisma, actor);
    const published = await loadScopedVersion(this.prisma, actor, versionId);
    const value = parseCorrectedValue(dto.value, published.max_value);
    const reason = requiredText(dto.reason, 'reason');
    return runAcademicIntentOnce(
      this.prisma,
      actor,
      dto.intent_id,
      { versionId, value: dto.value, reason },
      async (tx) => {
        const row = await appendGradeCorrection(tx, actor, published, {
          value,
          reason,
          intentId: dto.intent_id,
        });
        return row.id;
      },
      (id) => loadVersionView(this.prisma, actor, id),
      async () => {
        const latest = await loadLatestVersion(
          this.prisma,
          actor,
          published.assessment_id,
          published.learner_id,
        );
        if (latest && latest.id !== published.id) {
          await recordGradeConflict(this.prisma, actor, {
            assessmentId: published.assessment_id,
            learnerId: published.learner_id,
            intentId: dto.intent_id,
            authored: { value: dto.value, reason, base_version_id: versionId },
            baseVersion: published.version,
            current: latest,
            kind: 'CORRECTION_STALE_BASE',
          });
          throw new DomainException(
            ErrorCode.GRADE_STALE_BASE_VERSION,
            'Another change to this grade is pending; both versions are kept',
            { current_version: latest.version },
          );
        }
      },
    );
  }
}
