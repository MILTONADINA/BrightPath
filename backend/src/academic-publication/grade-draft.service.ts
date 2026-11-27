import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import type { AcademicActor } from './academic-publication-actor.helper';
import { runAcademicIntentOnce } from './academic-publication-intent.helper';
import { loadSignedAcademicPolicy } from './academic-publication-policy.helper';
import {
  assertLearnerOnRoster,
  assertLiveAssignment,
  loadScopedAssessment,
} from './grade-target.helper';
import {
  DRAFTABLE_STATES,
  GRADE_VERSION_SOURCES,
  GRADE_VERSION_STATES,
  type GradeVersionState,
} from './grade-version-states';
import {
  appendVersion,
  loadLatestVersion,
  recordGradeConflict,
} from './grade-version-store.helper';
import { loadVersionView } from './grade-version-view.helper';
import { AcademicPublicationSaveGradeDraftDto } from './dto/academic-publication-grade-draft.dto';
import { lockCurrentGradeTarget } from './grade-target-lock.helper';

type DraftConflictKind =
  'SCALE_CHANGED' | 'STALE_BASE_VERSION' | 'NOT_DRAFTABLE';

const CONFLICT_CODES: Record<DraftConflictKind, ErrorCode> = {
  SCALE_CHANGED: ErrorCode.GRADE_SCALE_CHANGED,
  STALE_BASE_VERSION: ErrorCode.GRADE_STALE_BASE_VERSION,
  NOT_DRAFTABLE: ErrorCode.GRADE_INVALID_TRANSITION,
};

/**
 * Saves one learner's grade draft as a new immutable version
 * (BP-GRADE-DRAFT-001, FR-004). A draft never publishes; NestJS validates the
 * exact decimal value against the server's bound maximum and a client total
 * is never accepted.
 */
@Injectable()
export class GradeDraftService {
  constructor(private readonly prisma: PrismaService) {}

  async saveDraft(
    actor: AcademicActor,
    assessmentId: string,
    learnerId: string,
    dto: AcademicPublicationSaveGradeDraftDto,
  ) {
    const assessment = await loadScopedAssessment(
      this.prisma,
      actor,
      assessmentId,
    );
    await assertLiveAssignment(this.prisma, actor, assessment);
    await assertLearnerOnRoster(this.prisma, actor, assessment, learnerId);
    const policy = await loadSignedAcademicPolicy(this.prisma, actor);

    const baseVersion = dto.base_version ?? null;
    const authored = {
      value: dto.value,
      drafted_max_value: dto.drafted_max_value,
      base_version: baseVersion,
    };

    return runAcademicIntentOnce(
      this.prisma,
      actor,
      dto.intent_id,
      { assessmentId, learnerId, ...authored },
      async (tx) => {
        const current = await lockCurrentGradeTarget(tx, actor, assessment);
        const value = this.parseValue(dto.value, current.maxValue);
        const prior = await loadLatestVersion(
          tx,
          actor,
          assessmentId,
          learnerId,
        );
        if ((prior?.version ?? null) !== baseVersion) {
          throw new DomainException(
            ErrorCode.GRADE_STALE_BASE_VERSION,
            'The grade changed since you loaded it',
          );
        }
        const row = await appendVersion(
          tx,
          actor,
          { assessmentId, learnerId },
          prior,
          {
            state: GRADE_VERSION_STATES.DRAFT,
            source: GRADE_VERSION_SOURCES.PORTAL,
            value,
            maxValue: current.maxValue,
            policyVersionId: policy.id,
            intentId: dto.intent_id,
          },
        );
        return row.id;
      },
      (id) => loadVersionView(this.prisma, actor, id),
      async () => {
        const latest = await loadLatestVersion(
          this.prisma,
          actor,
          assessmentId,
          learnerId,
        );
        const kind = this.conflictKind(
          latest?.version ?? null,
          latest?.state as GradeVersionState | undefined,
          baseVersion,
          assessment.maxValue,
          dto.drafted_max_value,
        );
        if (!kind) return;
        await recordGradeConflict(this.prisma, actor, {
          assessmentId,
          learnerId,
          intentId: dto.intent_id,
          authored,
          baseVersion,
          current: latest,
          kind,
        });
        throw new DomainException(
          CONFLICT_CODES[kind],
          'The grade changed since you loaded it; both versions are kept',
          { current_version: latest?.version ?? null },
        );
      },
      // The read AFTER waiting for supersede's lock needs a fresh snapshot.
      // Concurrent grade appends still arbitrate on the immutable version key.
      Prisma.TransactionIsolationLevel.ReadCommitted,
    );
  }

  /** Null when the draft may append; otherwise the conflict kind. */
  private conflictKind(
    latestVersion: number | null,
    latestState: GradeVersionState | undefined,
    baseVersion: number | null,
    serverMax: Prisma.Decimal,
    draftedMax: string,
  ): DraftConflictKind | null {
    if (!serverMax.equals(new Prisma.Decimal(draftedMax))) {
      return 'SCALE_CHANGED';
    }
    if (latestVersion !== baseVersion) return 'STALE_BASE_VERSION';
    if (latestState && !DRAFTABLE_STATES.includes(latestState)) {
      return 'NOT_DRAFTABLE';
    }
    return null;
  }

  /** Exact decimal in [0, max]; null stays "not entered" (never zero). */
  private parseValue(
    raw: string | null,
    max: Prisma.Decimal,
  ): Prisma.Decimal | null {
    if (raw === null) return null;
    const value = new Prisma.Decimal(raw);
    if (value.isNegative() || value.greaterThan(max)) {
      throw new DomainException(
        ErrorCode.GRADE_VALUE_OUT_OF_RANGE,
        'The score is outside the assessment range',
      );
    }
    return value;
  }
}
