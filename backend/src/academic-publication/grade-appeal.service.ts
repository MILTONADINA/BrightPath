import { Injectable } from '@nestjs/common';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import { runAcademicIntentOnce } from './academic-publication-intent.helper';
import {
  loadSignedAcademicPolicy,
  requiredText,
} from './academic-publication-policy.helper';
import { refuseOnHistoryGuard } from '../common/history-guard-refusal.helper';
import {
  appealAlreadyDecided,
  appealDeadline,
  assertEvidenceMinimum,
  assertImpartialReviewer,
  assertNoOpenAppeal,
  assertWithinDeadline,
  loadScopedAppeal,
  requireAppealProcedure,
  toGradeAppealView,
} from './grade-appeal.helper';
import {
  appendGradeCorrection,
  parseCorrectedValue,
} from './grade-correction.helper';
import {
  GRADE_APPEAL_STATUSES,
  GRADE_VERSION_STATES,
} from './grade-version-states';
import { loadScopedVersion, versionScope } from './grade-version-store.helper';
import {
  AcademicPublicationFileAppealDto,
  AcademicPublicationResolveAppealDto,
} from './dto/academic-publication-grade-appeal.dto';

const OUTCOME_STATUS = {
  CONFIRM: GRADE_APPEAL_STATUSES.CONFIRMED,
  REMAND: GRADE_APPEAL_STATUSES.REMANDED,
  CORRECT: GRADE_APPEAL_STATUSES.CORRECTED,
} as const;

/**
 * Files and resolves one grade appeal under the school's signed procedure
 * (BP-GRADE-APPEAL-001, FR-012). An appeal never rewrites a grade: a CORRECT
 * outcome appends a linked correction version that follows the configured
 * review path, and the published version stays immutable history.
 */
@Injectable()
export class GradeAppealService {
  constructor(private readonly prisma: PrismaService) {}

  async file(
    actor: AcademicActor,
    versionId: string,
    dto: AcademicPublicationFileAppealDto,
  ) {
    const policy = await loadSignedAcademicPolicy(this.prisma, actor);
    const procedure = requireAppealProcedure(policy);
    const version = await loadScopedVersion(this.prisma, actor, versionId);
    const publication = await this.prisma.grade_publications.findFirst({
      where: {
        ...versionScope(actor),
        grade_version_id: version.id,
        withdrawn_at: null,
        superseded_by_publication_id: null,
      },
      select: { published_at: true },
    });
    if (version.state !== GRADE_VERSION_STATES.PUBLISHED || !publication) {
      throw new DomainException(
        ErrorCode.GRADE_INVALID_TRANSITION,
        'Only the current published grade can be appealed',
      );
    }
    const deadline = appealDeadline(
      publication.published_at,
      procedure.windowDays,
    );
    const grounds = requiredText(dto.grounds, 'grounds');
    return runAcademicIntentOnce(
      this.prisma,
      actor,
      dto.intent_id,
      { versionId, grounds, evidence: [...dto.evidence_refs].sort() },
      async (tx) => {
        await assertNoOpenAppeal(tx, actor, version.id);
        const appeal = await tx.grade_appeals.create({
          data: {
            ...versionScope(actor),
            published_version_id: version.id,
            assessment_id: version.assessment_id,
            learner_id: version.learner_id,
            appellant_id: actor.actorId,
            grounds,
            evidence_refs: dto.evidence_refs,
            policy_version_id: policy.id,
            deadline_at: deadline,
            status: GRADE_APPEAL_STATUSES.FILED,
          },
        });
        return appeal.id;
      },
      async (id) =>
        toGradeAppealView(await loadScopedAppeal(this.prisma, actor, id)),
      () =>
        new Promise<void>((resolve) => {
          assertWithinDeadline(deadline);
          assertEvidenceMinimum(dto.evidence_refs, procedure.evidenceMinimum);
          resolve();
        }),
    );
  }

  async resolve(
    actor: AcademicActor,
    appealId: string,
    dto: AcademicPublicationResolveAppealDto,
  ) {
    const policy = await loadSignedAcademicPolicy(this.prisma, actor);
    requireAppealProcedure(policy);
    const appeal = await loadScopedAppeal(this.prisma, actor, appealId);
    if (dto.outcome === 'CORRECT' && !dto.corrected_value) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_REQUIRED,
        'A corrected value is required for a CORRECT outcome',
      );
    }
    const reason = requiredText(dto.reason, 'reason');
    const notice = requiredText(dto.next_review_notice, 'next review notice');
    return runAcademicIntentOnce(
      this.prisma,
      actor,
      dto.intent_id,
      { appealId, ...dto, reason },
      async (tx) => {
        let correctionId: string | null = null;
        if (dto.outcome === 'CORRECT' && dto.corrected_value) {
          const published = await loadScopedVersion(
            tx,
            actor,
            appeal.published_version_id,
          );
          const correction = await appendGradeCorrection(tx, actor, published, {
            value: parseCorrectedValue(
              dto.corrected_value,
              published.max_value,
            ),
            reason,
            intentId: dto.intent_id,
            appealId,
          });
          correctionId = correction.id;
        }
        // The database guard (gate [73]) refuses any change to a decision already
        // recorded; that refusal is this route's declared duplicate-decision error.
        const decision = tx.grade_appeals.updateMany({
          where: {
            ...versionScope(actor),
            id: appealId,
            status: GRADE_APPEAL_STATUSES.FILED,
          },
          data: {
            status: OUTCOME_STATUS[dto.outcome],
            reviewer_id: actor.actorId,
            reviewer_conflict_declared: dto.conflict_declared,
            decision_reason: reason,
            next_review_notice: notice,
            correction_version_id: correctionId,
            decided_at: new Date(),
          },
        });
        const decided = await refuseOnHistoryGuard(
          decision,
          'grade_appeals',
          appealAlreadyDecided,
        );
        if (decided.count !== 1) {
          throw appealAlreadyDecided();
        }
        return appealId;
      },
      async (id) =>
        toGradeAppealView(await loadScopedAppeal(this.prisma, actor, id)),
      async () => {
        if (appeal.status !== GRADE_APPEAL_STATUSES.FILED) {
          throw appealAlreadyDecided();
        }
        await assertImpartialReviewer(
          this.prisma,
          actor,
          appeal,
          dto.conflict_declared,
        );
      },
    );
  }
}
