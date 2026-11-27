import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import {
  effectDigest,
  runAcademicIntentOnce,
} from './academic-publication-intent.helper';
import {
  assertStageEnabled,
  loadSignedAcademicPolicy,
} from './academic-publication-policy.helper';
import { loadIntentVersionViews } from './grade-intent-views.helper';
import { parseCorrectedValue } from './grade-correction.helper';
import {
  assertLiveAssignment,
  loadRosterLearnerIds,
  loadScopedAssessment,
} from './grade-target.helper';
import {
  DRAFTABLE_STATES,
  GRADE_VERSION_SOURCES,
  GRADE_VERSION_STATES,
  type GradeVersionState,
} from './grade-version-states';
import { appendVersion, loadLatestVersion } from './grade-version-store.helper';
import { lockCurrentGradeTarget } from './grade-target-lock.helper';
import {
  AcademicPublicationBulkDraftConfirmDto,
  AcademicPublicationBulkDraftPreviewDto,
} from './dto/academic-publication-bulk.dto';

type Db = Prisma.TransactionClient;

/**
 * Optional bulk grade-draft change (BP-GRADE-BULK-DRAFT-001, FR-005). The
 * operation is profile-denied in FIRST_SCHOOL_PORTAL_V1 and additionally needs
 * the school's signed policy to enable it. The only transformation is an
 * explicit per-learner value list: the preview shows exact before/after values,
 * a null entry leaves the learner untouched (blank never becomes zero), the
 * confirm must carry the preview digest and current bases, and the result is
 * ordinary DRAFT versions, reversible before submission.
 */
@Injectable()
export class GradeBulkDraftService {
  constructor(private readonly prisma: PrismaService) {}

  async preview(
    actor: AcademicActor,
    assessmentId: string,
    dto: AcademicPublicationBulkDraftPreviewDto,
  ) {
    const changes = await this.computeChanges(
      this.prisma,
      actor,
      assessmentId,
      dto,
    );
    return {
      assessment_id: assessmentId,
      changes,
      preview_digest: effectDigest(changes),
    };
  }

  async confirm(
    actor: AcademicActor,
    assessmentId: string,
    dto: AcademicPublicationBulkDraftConfirmDto,
  ) {
    const policy = await loadSignedAcademicPolicy(this.prisma, actor);
    return runAcademicIntentOnce(
      this.prisma,
      actor,
      dto.intent_id,
      { assessmentId, digest: dto.preview_digest },
      async (tx) => {
        const target = await loadScopedAssessment(tx, actor, assessmentId);
        const assessment = await lockCurrentGradeTarget(tx, actor, target);
        const changes = await this.computeChanges(tx, actor, assessmentId, dto);
        if (effectDigest(changes) !== dto.preview_digest) {
          throw new DomainException(
            ErrorCode.GRADE_BULK_PREVIEW_STALE,
            'The grades changed since the preview; preview again',
          );
        }

        for (const change of changes) {
          const prior = await loadLatestVersion(
            tx,
            actor,
            assessmentId,
            change.learner_id,
          );
          await appendVersion(
            tx,
            actor,
            { assessmentId, learnerId: change.learner_id },
            prior,
            {
              state: GRADE_VERSION_STATES.DRAFT,
              source: GRADE_VERSION_SOURCES.BULK_DRAFT,
              value: new Prisma.Decimal(change.after),
              maxValue: assessment.maxValue,
              policyVersionId: policy.id,
              intentId: dto.intent_id,
            },
          );
        }
        return dto.intent_id;
      },
      (intentId) =>
        loadIntentVersionViews(this.prisma, actor, assessmentId, intentId),
      undefined,
      Prisma.TransactionIsolationLevel.ReadCommitted,
    );
  }

  private async computeChanges(
    db: Db,
    actor: AcademicActor,
    assessmentId: string,
    dto: AcademicPublicationBulkDraftPreviewDto,
  ) {
    const policy = await loadSignedAcademicPolicy(db, actor);
    assertStageEnabled(policy.bulkGradeDraftEnabled, 'bulk draft');
    const assessment = await loadScopedAssessment(db, actor, assessmentId);
    await assertLiveAssignment(this.prisma, actor, assessment);
    const roster = new Set(await loadRosterLearnerIds(db, actor, assessment));
    const changes: {
      learner_id: string;
      base_version: number | null;
      before: string | null;
      after: string;
    }[] = [];
    for (const entry of [...dto.entries].sort((a, b) =>
      a.learner_id.localeCompare(b.learner_id),
    )) {
      if (entry.value === null) continue;
      if (!roster.has(entry.learner_id)) {
        throw new DomainException(
          ErrorCode.GRADE_LEARNER_NOT_ON_ROSTER,
          'A learner is not on this roster',
        );
      }
      const after = parseCorrectedValue(entry.value, assessment.maxValue);
      const latest = await loadLatestVersion(
        db,
        actor,
        assessmentId,
        entry.learner_id,
      );
      if (
        latest &&
        !DRAFTABLE_STATES.includes(latest.state as GradeVersionState)
      ) {
        throw new DomainException(
          ErrorCode.GRADE_INVALID_TRANSITION,
          'Only drafts can change in bulk',
        );
      }
      changes.push({
        learner_id: entry.learner_id,
        base_version: latest?.version ?? null,
        before: latest?.value?.toString() ?? null,
        after: after.toString(),
      });
    }
    return changes;
  }
}
