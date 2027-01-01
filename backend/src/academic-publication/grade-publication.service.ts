import { beforeWrite } from '../common/errors/before-write.helper';
import { Injectable } from '@nestjs/common';
import { DomainException, ErrorCode } from '../common/errors';
import { refuseOnHistoryGuard } from '../common/history-guard-refusal.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import { runAcademicIntentOnce } from './academic-publication-intent.helper';
import {
  loadSignedAcademicPolicy,
  requiredText,
} from './academic-publication-policy.helper';
import { advanceGradeProjection } from './grade-projection.helper';
import { assertNotPreparer } from './grade-review.helper';
import {
  GRADE_VERSION_SOURCES,
  GRADE_VERSION_STATES,
} from './grade-version-states';
import {
  appendVersion,
  assertLatest,
  loadScopedVersion,
  notCurrentPublication,
  versionScope,
} from './grade-version-store.helper';
import { loadVersionView } from './grade-version-view.helper';
import {
  AcademicPublicationPublishGradeDto,
  AcademicPublicationWithdrawGradeDto,
} from './dto/academic-publication-grade-publication.dto';

/**
 * Explicit per-grade publication to the authorized staff audience
 * (BP-GRADE-PUBLISH-001, FR-009, FR-014) and withdrawal from the current
 * projection without erasing history (BP-GRADE-WITHDRAW-001, FR-011).
 * Neither sends a learner or guardian notification: the first profile has no
 * learner/guardian audience (O-01-2), so there is no notification to fail.
 */
@Injectable()
export class GradePublicationService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(
    actor: AcademicActor,
    versionId: string,
    dto: AcademicPublicationPublishGradeDto,
  ) {
    const version = await beforeWrite(async () => {
      await loadSignedAcademicPolicy(this.prisma, actor);
      const version = await loadScopedVersion(this.prisma, actor, versionId);
      if (version.state !== GRADE_VERSION_STATES.APPROVED) {
        throw new DomainException(
          ErrorCode.GRADE_NOT_APPROVED,
          'Only an approved grade version can be published',
        );
      }
      return version;
    });
    return runAcademicIntentOnce(
      this.prisma,
      actor,
      dto.intent_id,
      { versionId, audience: dto.audience },
      async (tx) => {
        await beforeWrite(async () => {
          await assertLatest(tx, actor, version);
          await assertNotPreparer(tx, actor, version, 'PUBLICATION');
        });
        const published = await appendVersion(
          tx,
          actor,
          {
            assessmentId: version.assessment_id,
            learnerId: version.learner_id,
          },
          version,
          {
            state: GRADE_VERSION_STATES.PUBLISHED,
            source: GRADE_VERSION_SOURCES.REVIEW,
            intentId: dto.intent_id,
          },
        );
        const publication = await tx.grade_publications.create({
          data: {
            ...versionScope(actor),
            grade_version_id: published.id,
            assessment_id: version.assessment_id,
            learner_id: version.learner_id,
            audience: dto.audience,
            published_by: actor.actorId,
          },
        });
        // A correction's publication supersedes the earlier publication; the
        // earlier version row itself is immutable and stays as history.
        await tx.grade_publications.updateMany({
          where: {
            ...versionScope(actor),
            assessment_id: version.assessment_id,
            learner_id: version.learner_id,
            id: { not: publication.id },
            superseded_by_publication_id: null,
            withdrawn_at: null,
          },
          data: { superseded_by_publication_id: publication.id },
        });
        await advanceGradeProjection(tx, actor, published, {
          state: 'PUBLISHED',
          publicationId: publication.id,
        });
        return published.id;
      },
      (id) => loadVersionView(this.prisma, actor, id),
    );
  }

  async withdraw(
    actor: AcademicActor,
    versionId: string,
    dto: AcademicPublicationWithdrawGradeDto,
  ) {
    await loadSignedAcademicPolicy(this.prisma, actor);
    const version = await loadScopedVersion(this.prisma, actor, versionId);
    if (version.state !== GRADE_VERSION_STATES.PUBLISHED) {
      throw new DomainException(
        ErrorCode.GRADE_INVALID_TRANSITION,
        'Only a published grade can be withdrawn',
      );
    }
    const reason = requiredText(dto.reason, 'reason');
    const notice = requiredText(dto.notice, 'notice');
    return runAcademicIntentOnce(
      this.prisma,
      actor,
      dto.intent_id,
      { versionId, reason, notice },
      async (tx) => {
        // A pending correction must be decided first: one current state only.
        await beforeWrite(() => assertLatest(tx, actor, version));
        const publication = await tx.grade_publications.findFirst({
          where: {
            ...versionScope(actor),
            grade_version_id: version.id,
            withdrawn_at: null,
            superseded_by_publication_id: null,
          },
          select: { id: true },
        });
        if (!publication) throw notCurrentPublication();
        const withdrawn = await appendVersion(
          tx,
          actor,
          {
            assessmentId: version.assessment_id,
            learnerId: version.learner_id,
          },
          version,
          {
            state: GRADE_VERSION_STATES.WITHDRAWN,
            source: GRADE_VERSION_SOURCES.REVIEW,
            reason,
            intentId: dto.intent_id,
          },
        );
        // The database guard (gate [73]) admits one complete withdrawal of a
        // current publication; its refusal is this route's declared error.
        const withdrawal = tx.grade_publications.updateMany({
          where: {
            ...versionScope(actor),
            id: publication.id,
            withdrawn_at: null,
          },
          data: {
            withdrawn_at: new Date(),
            withdrawn_by: actor.actorId,
            withdrawn_reason: reason,
            withdrawal_notice: notice,
          },
        });
        await refuseOnHistoryGuard(
          withdrawal,
          'grade_publications',
          notCurrentPublication,
        );
        await advanceGradeProjection(tx, actor, withdrawn, {
          state: 'WITHDRAWN',
          publicationId: null,
        });
        return withdrawn.id;
      },
      (id) => loadVersionView(this.prisma, actor, id),
    );
  }
}
