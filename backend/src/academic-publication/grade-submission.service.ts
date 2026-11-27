import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import { runAcademicIntentOnce } from './academic-publication-intent.helper';
import { loadSignedAcademicPolicy } from './academic-publication-policy.helper';
import {
  assertLiveAssignment,
  loadRosterLearnerIds,
  loadScopedAssessment,
} from './grade-target.helper';
import {
  GRADE_VERSION_SOURCES,
  GRADE_VERSION_STATES,
} from './grade-version-states';
import {
  appendVersion,
  loadLatestVersion,
  recordGradeConflict,
  type GradeVersionRow,
} from './grade-version-store.helper';
import { loadIntentVersionViews } from './grade-intent-views.helper';
import { AcademicPublicationSubmitGradesDto } from './dto/academic-publication-grade-submit.dto';

type Db = Prisma.TransactionClient;

/**
 * Submits a complete cohort of drafts to the configured next review state
 * (BP-GRADE-SUBMIT-001, FR-006). Every roster learner must have a current
 * entered draft at exactly the submitted base version; anything else is a
 * typed refusal and nothing is exposed.
 */
@Injectable()
export class GradeSubmissionService {
  constructor(private readonly prisma: PrismaService) {}

  async submit(actor: AcademicActor, dto: AcademicPublicationSubmitGradesDto) {
    const assessment = await loadScopedAssessment(
      this.prisma,
      actor,
      dto.assessment_id,
    );
    await assertLiveAssignment(this.prisma, actor, assessment);
    const policy = await loadSignedAcademicPolicy(this.prisma, actor);
    const roster = await loadRosterLearnerIds(this.prisma, actor, assessment);
    const bases = new Map(
      dto.base_versions.map((b) => [b.learner_id, b.version]),
    );
    return runAcademicIntentOnce(
      this.prisma,
      actor,
      dto.intent_id,
      { assessment_id: dto.assessment_id, base_versions: [...bases].sort() },
      async (tx) => {
        if (await this.findStale(tx, actor, dto, bases)) {
          throw new DomainException(
            ErrorCode.GRADE_STALE_BASE_VERSION,
            'A grade changed after you loaded the cohort',
          );
        }
        for (const learnerId of roster) {
          const prior = await loadLatestVersion(
            tx,
            actor,
            dto.assessment_id,
            learnerId,
          );
          await appendVersion(
            tx,
            actor,
            { assessmentId: dto.assessment_id, learnerId },
            prior,
            {
              state: GRADE_VERSION_STATES.SUBMITTED,
              source: GRADE_VERSION_SOURCES.PORTAL,
              policyVersionId: policy.id,
              intentId: dto.intent_id,
            },
          );
        }
        return dto.intent_id;
      },
      (intentId) =>
        loadIntentVersionViews(this.prisma, actor, dto.assessment_id, intentId),
      async () => {
        this.assertCoversRoster(roster, bases);

        const stale = await this.findStale(this.prisma, actor, dto, bases);
        if (stale) {
          await recordGradeConflict(this.prisma, actor, {
            assessmentId: dto.assessment_id,
            learnerId: stale.learnerId,
            intentId: dto.intent_id,
            authored: { base_version: stale.base },
            baseVersion: stale.base,
            current: stale.current,
            kind: 'SUBMIT_STALE_BASE',
          });
          throw new DomainException(
            ErrorCode.GRADE_STALE_BASE_VERSION,
            'A grade changed after you loaded the cohort; both versions are kept',
            {
              learner_id: stale.learnerId,
              current_version: stale.current?.version ?? null,
            },
          );
        }
      },
    );
  }

  /** Every roster learner, and only roster learners, must be submitted. */
  private assertCoversRoster(roster: string[], bases: Map<string, number>) {
    const rosterSet = new Set(roster);
    const missing = roster.filter((id) => !bases.has(id));
    const extra = [...bases.keys()].filter((id) => !rosterSet.has(id));
    if (missing.length > 0 || extra.length > 0) {
      throw new DomainException(
        ErrorCode.GRADE_SUBMISSION_INCOMPLETE,
        'The submission does not match the current roster',
        { missing_count: missing.length, unexpected_count: extra.length },
      );
    }
  }

  /**
   * The first learner whose current version is not the submitted base, not a
   * draft, or not entered; null when the cohort is submittable.
   */
  private async findStale(
    db: Db,
    actor: AcademicActor,
    dto: AcademicPublicationSubmitGradesDto,
    bases: Map<string, number>,
  ): Promise<{
    learnerId: string;
    base: number;
    current: GradeVersionRow | null;
  } | null> {
    for (const [learnerId, base] of bases) {
      const current = await loadLatestVersion(
        db,
        actor,
        dto.assessment_id,
        learnerId,
      );
      if (!current || current.version !== base) {
        return { learnerId, base, current };
      }
      if (current.state !== GRADE_VERSION_STATES.DRAFT) {
        throw new DomainException(
          ErrorCode.GRADE_INVALID_TRANSITION,
          'Only a current draft can be submitted',
          { learner_id: learnerId },
        );
      }
      if (current.value === null) {
        throw new DomainException(
          ErrorCode.GRADE_SUBMISSION_INCOMPLETE,
          'A learner has no entered grade',
          { learner_id: learnerId },
        );
      }
    }
    return null;
  }
}
