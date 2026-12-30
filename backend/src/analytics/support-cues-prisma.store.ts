import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AnalyticsCapabilityGrantSource,
  DenyAllAnalyticsCapabilityGrantSource,
} from './analytics-capability.guard';
import { holdsCapabilityForLeaf } from './analytics-capability-context.helper';
import { SupportCueState } from './lms-analytics-recognition.helper';
import {
  StoredIndicatorValue,
  SupportCueGenerationStore,
} from './support-cue-generation.service';
import { CueScope, SupportCueRow } from './support-cues.service';
import {
  SupportCueReviewRecord,
  SupportCueReviewWrite,
} from './support-cue-review-intent.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

const OPEN_STATES: SupportCueState[] = ['SUGGESTED', 'UNDER_REVIEW'];

type CueRecord = {
  id: string;
  student_id: string;
  reason_codes: string[];
  sources: Prisma.JsonValue;
  missing_sources: Prisma.JsonValue;
  limits: string;
  state: string;
  reviewed_by: string | null;
  reviewed_at: Date | null;
  intent_id: string | null;
  source_value_id: string | null;
};

function stringList(value: Prisma.JsonValue): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

export function toCueRow(record: CueRecord): SupportCueRow {
  return {
    id: record.id,
    studentId: record.student_id,
    reasonCodes: [...record.reason_codes],
    sources: stringList(record.sources),
    missingSources: stringList(record.missing_sources),
    limits: record.limits,
    state: record.state as SupportCueState,
    reviewedBy: record.reviewed_by,
    reviewedAt: record.reviewed_at,
    intentId: record.intent_id,
    sourceValueId: record.source_value_id,
  };
}

/**
 * Prisma persistence for support cues and generation. service_role bypasses
 * RLS, so every query predicates tenant_id and organization_id (the leaf).
 */
@Injectable()
export class SupportCuesPrismaStore implements SupportCueGenerationStore {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: AnalyticsCapabilityGrantSource = new DenyAllAnalyticsCapabilityGrantSource(),
  ) {}

  private leaf(scope: CueScope) {
    return { tenant_id: scope.tenantId, organization_id: scope.organizationId };
  }

  private audience(scope: CueScope) {
    return scope.studentIds
      ? { student_id: { in: [...scope.studentIds] } }
      : {};
  }

  async insertCue(scope: CueScope, row: SupportCueRow): Promise<void> {
    try {
      await this.prisma.support_cues.create({
        data: {
          id: row.id,
          ...this.leaf(scope),
          student_id: row.studentId,
          reason_codes: row.reasonCodes,
          sources: row.sources,
          missing_sources: row.missingSources,
          limits: row.limits,
          state: row.state,
          intent_id: row.intentId ?? null,
          source_value_id: row.sourceValueId ?? null,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new Error('INTENT_ALREADY_RECORDED');
      }
      throw error;
    }
  }

  async findCue(scope: CueScope, cueId: string): Promise<SupportCueRow | null> {
    const row = await this.prisma.support_cues.findFirst({
      where: { id: cueId, ...this.leaf(scope) },
    });
    return row ? toCueRow(row) : null;
  }

  async findByIntent(
    scope: CueScope,
    intentId: string,
  ): Promise<SupportCueRow | null> {
    const row = await this.prisma.support_cues.findFirst({
      where: { intent_id: intentId, ...this.leaf(scope) },
    });
    return row ? toCueRow(row) : null;
  }

  async findIndicatorValue(
    scope: CueScope,
    valueId: string,
  ): Promise<StoredIndicatorValue | null> {
    const row = await this.prisma.participation_indicator_values.findFirst({
      where: { id: valueId, ...this.leaf(scope) },
      select: { student_id: true, completeness: true },
    });
    if (!row) return null;
    const c = row.completeness as Record<string, unknown>;
    return {
      studentId: row.student_id,
      completeness: {
        present: stringList(c.present as Prisma.JsonValue),
        missing: stringList(c.missing as Prisma.JsonValue),
        stale: stringList(c.stale as Prisma.JsonValue),
      },
    };
  }

  /** Capability check, not a role check: generate or review for this leaf. */
  isReviewerForLeaf(
    scope: CueScope,
    actorId: string,
    purpose: 'generate' | 'review' = 'review',
  ): Promise<boolean> {
    return holdsCapabilityForLeaf(
      this.grants,
      scope,
      actorId,
      purpose === 'generate'
        ? 'analytics.support_cue.generate'
        : 'analytics.support_cue.review',
    );
  }

  async findReviewQueue(
    scope: CueScope,
    cursor: string | null,
    limit: number,
  ): Promise<SupportCueRow[]> {
    const rows = await this.prisma.support_cues.findMany({
      where: {
        ...this.leaf(scope),
        ...this.audience(scope),
        state: { in: OPEN_STATES },
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit,
    });
    return rows.map(toCueRow);
  }

  async countOpen(scope: CueScope): Promise<number> {
    return this.prisma.support_cues.count({
      where: {
        ...this.leaf(scope),
        ...this.audience(scope),
        state: { in: OPEN_STATES },
      },
    });
  }

  /** FR-005: the review recorded under a body intent (tenant + leaf scoped). */
  async findReviewByIntent(
    scope: CueScope,
    intentId: string,
  ): Promise<SupportCueReviewRecord | null> {
    const row = await this.prisma.support_cue_reviews.findFirst({
      where: { intent_id: intentId, ...this.leaf(scope) },
    });
    if (!row) return null;
    return {
      cueId: row.cue_id,
      reviewerId: row.reviewer_id,
      intentId: row.intent_id,
      outcome: row.outcome as SupportCueReviewRecord['outcome'],
      note: row.note,
      requestDigest: row.request_digest,
      toState: row.to_state as SupportCueState,
      createdAt: row.created_at,
    };
  }

  /**
   * Compare-and-set on the current state. A human review (reviewerId set)
   * writes its `support_cue.reviewed` audit row in the same transaction as the
   * state change; a lost compare-and-set writes no audit row. With `review`
   * (the body intent, outcome and note) the append-only review row is written
   * in the same transaction too; a unique-intent race rolls everything back
   * and surfaces as INTENT_ALREADY_RECORDED so the service can replay it.
   */
  async applyTransition(
    scope: CueScope,
    cueId: string,
    from: SupportCueState,
    to: SupportCueState,
    reviewerId: string | null,
    review?: SupportCueReviewWrite,
  ): Promise<boolean> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const result = await tx.support_cues.updateMany({
          where: { id: cueId, state: from, ...this.leaf(scope) },
          data: {
            state: to,
            reviewed_by: reviewerId,
            reviewed_at: reviewerId
              ? (review?.reviewedAt ?? new Date())
              : undefined,
          },
        });
        if (result.count !== 1) return false;
        if (reviewerId && review) {
          await tx.support_cue_reviews.create({
            data: {
              ...this.leaf(scope),
              cue_id: cueId,
              intent_id: review.intentId,
              reviewer_id: reviewerId,
              outcome: review.outcome,
              note: review.note,
              request_digest: review.requestDigest,
              from_state: from,
              to_state: to,
              created_at: review.reviewedAt,
            },
          });
        }
        if (reviewerId) {
          await writeAuditWithFact(tx, {
            data: {
              tenant_id: scope.tenantId,
              user_id: reviewerId,
              school_id: scope.organizationId,
              action: 'support_cue.reviewed',
              resource_type: 'support_cue',
              resource_id: cueId,
              changes: review
                ? {
                    from,
                    to,
                    outcome: review.outcome,
                    intent_id: review.intentId,
                    note: review.note,
                  }
                : { from, to },
              status: 'success',
            },
          });
        }
        return true;
      });
    } catch (error) {
      if (
        review &&
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new Error('INTENT_ALREADY_RECORDED');
      }
      throw error;
    }
  }
}
