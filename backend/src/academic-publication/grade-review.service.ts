import { beforeWrite } from '../common/errors/before-write.helper';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import { runAcademicIntentOnce } from './academic-publication-intent.helper';
import {
  assertStageEnabled,
  loadSignedAcademicPolicy,
  requiredText,
} from './academic-publication-policy.helper';
import {
  GRADE_REVIEW_KINDS,
  GRADE_VERSION_SOURCES,
  GRADE_VERSION_STATES,
  type GradeVersionState,
} from './grade-version-states';
import {
  appendVersion,
  loadScopedVersion,
  versionScope,
} from './grade-version-store.helper';
import { assertGradeReviewable, type ReviewKind } from './grade-review.helper';
import { loadVersionView } from './grade-version-view.helper';
import {
  AcademicPublicationDecideGradeDto,
  AcademicPublicationModerateGradeDto,
} from './dto/academic-publication-grade-review.dto';

/**
 * Moderation (BP-GRADE-MODERATE-001) and approval (BP-GRADE-APPROVE-001) of
 * one grade version under separation of duties (FR-007, FR-008, FR-014).
 * A decision appends a new version; it never approves implicitly, a stage the
 * policy requires is never skipped, and one version receives at most one
 * decision of each kind.
 */
@Injectable()
export class GradeReviewService {
  constructor(private readonly prisma: PrismaService) {}

  async moderate(
    actor: AcademicActor,
    versionId: string,
    dto: AcademicPublicationModerateGradeDto,
  ) {
    const policy = await loadSignedAcademicPolicy(this.prisma, actor);
    assertStageEnabled(policy.moderationRequired, 'moderation');
    const nextState =
      dto.outcome === 'CONFIRMED'
        ? GRADE_VERSION_STATES.MODERATED
        : GRADE_VERSION_STATES.RETURNED;
    return this.review(actor, versionId, dto.intent_id, {
      kind: GRADE_REVIEW_KINDS.MODERATION,
      eligible: GRADE_VERSION_STATES.SUBMITTED,
      conflictDeclared: dto.conflict_declared,
      outcome: dto.outcome,
      note: dto.note?.trim() || null,
      nextState,
      payload: dto,
    });
  }

  async decide(
    actor: AcademicActor,
    versionId: string,
    dto: AcademicPublicationDecideGradeDto,
  ) {
    const policy = await loadSignedAcademicPolicy(this.prisma, actor);
    // Omitting a stage never auto-approves it: with moderation configured only
    // a MODERATED version is eligible.
    const eligible = policy.moderationRequired
      ? GRADE_VERSION_STATES.MODERATED
      : GRADE_VERSION_STATES.SUBMITTED;
    const nextState =
      dto.decision === 'APPROVE'
        ? GRADE_VERSION_STATES.APPROVED
        : GRADE_VERSION_STATES.REJECTED;
    return this.review(actor, versionId, dto.intent_id, {
      kind: GRADE_REVIEW_KINDS.APPROVAL,
      eligible,
      conflictDeclared: dto.conflict_declared,
      outcome: dto.decision,
      note: requiredText(dto.reason, 'reason'),
      nextState,
      payload: dto,
    });
  }

  private async review(
    actor: AcademicActor,
    versionId: string,
    intentId: string,
    input: {
      kind: ReviewKind;
      eligible: GradeVersionState;
      conflictDeclared: boolean;
      outcome: string;
      note: string | null;
      nextState: GradeVersionState;
      payload: object;
    },
  ) {
    const version = await beforeWrite(() =>
      loadScopedVersion(this.prisma, actor, versionId),
    );
    return runAcademicIntentOnce(
      this.prisma,
      actor,
      intentId,
      { versionId, ...input.payload },
      async (tx) => {
        await beforeWrite(() =>
          assertGradeReviewable(tx, actor, version, input),
        );
        const next = await appendVersion(
          tx,
          actor,
          {
            assessmentId: version.assessment_id,
            learnerId: version.learner_id,
          },
          version,
          {
            state: input.nextState,
            source: GRADE_VERSION_SOURCES.REVIEW,
            reason: input.note,
            intentId,
          },
        );
        await tx.grade_reviews.create({
          data: {
            ...versionScope(actor),
            grade_version_id: version.id,
            kind: input.kind,
            reviewer_id: actor.actorId,
            outcome: input.outcome,
            conflict_declared: input.conflictDeclared,
            note: input.note,
            base_version: version.version,
            result_version_id: next.id,
          },
        });
        return next.id;
      },
      (id) => loadVersionView(this.prisma, actor, id),
    );
  }
}
