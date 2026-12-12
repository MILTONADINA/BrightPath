import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AnalyticsCapabilityGrantSource,
  DenyAllAnalyticsCapabilityGrantSource,
} from './analytics-capability.guard';
import { holdsCapabilityForLeaf } from './analytics-capability-context.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { ContestReviewResult } from './participation-contest.helper';
import { isStaffAssignedToSection } from './participation-assignment.helper';
import {
  ContestRow,
  ContestScope,
  ParticipationContestStore,
} from './participation-contests.service';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

/** Roles that may review a contest for the school (FR-003 human reviewer). */

type ContestRecord = {
  id: string;
  value_id: string;
  raised_by: string;
  reason: string;
  intent_id: string;
  state: string;
  reviewed_by: string | null;
  outcome: string | null;
};

function toContest(record: ContestRecord, studentId: string): ContestRow {
  return {
    id: record.id,
    valueId: record.value_id,
    studentId,
    raisedBy: record.raised_by,
    reason: record.reason,
    intentId: record.intent_id,
    state: record.state === 'REVIEWED' ? 'REVIEWED' : 'OPEN',
    reviewedBy: record.reviewed_by,
    outcome: record.outcome as ContestRow['outcome'],
  };
}

/**
 * Prisma persistence for participation contests (FR-003). The store has no
 * write to marks, attendance or enrolment. Every query predicates the tenant
 * and the school leaf.
 */
@Injectable()
export class ParticipationContestPrismaStore implements ParticipationContestStore {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: AnalyticsCapabilityGrantSource = new DenyAllAnalyticsCapabilityGrantSource(),
  ) {}

  /** The learner is read from the indicator value, which the contest references. */
  private async hydrate(
    scope: ContestScope,
    record: ContestRecord,
  ): Promise<ContestRow> {
    const studentId = await this.findValueStudent(scope, record.value_id);
    return toContest(record, studentId ?? '');
  }

  async findValueStudent(
    scope: ContestScope,
    valueId: string,
  ): Promise<string | null> {
    const row = await this.prisma.participation_indicator_values.findFirst({
      where: {
        id: valueId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      select: { student_id: true },
    });
    return row?.student_id ?? null;
  }

  /**
   * A contest is raised by a staff member assigned to a class the learner is
   * enrolled in (no guardian linking exists yet, so no other actor may raise).
   */
  async canRaiseFor(
    scope: ContestScope,
    actorId: string,
    studentId: string,
  ): Promise<boolean> {
    // FR-003 / features/feature-63 line 116: the learner may contest their own
    // indicator. The learner row is tenant and school scoped like every read.
    const own = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        profile_id: actorId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (own) return true;
    const enrolments = await this.prisma.student_enrollments.findMany({
      where: {
        tenant_id: scope.tenantId,
        student_id: studentId,
        status: { in: ENROLLED_STATUSES },
        deleted_at: null,
      },
      select: { class_section_id: true },
      take: 100,
    });
    for (const row of enrolments) {
      if (
        await isStaffAssignedToSection(
          this.prisma,
          scope.tenantId,
          actorId,
          row.class_section_id,
        )
      ) {
        return true;
      }
    }
    return false;
  }

  /** Capability check, not a role check (OWNER-GRANT-001). */
  isReviewerForLeaf(scope: ContestScope, actorId: string): Promise<boolean> {
    return holdsCapabilityForLeaf(
      this.grants,
      scope,
      actorId,
      'analytics.participation.contest.review',
    );
  }

  async findOpenContestForValue(
    scope: ContestScope,
    valueId: string,
  ): Promise<ContestRow | null> {
    const row = await this.prisma.participation_contests.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        value_id: valueId,
        state: 'OPEN',
      },
    });
    return row ? this.hydrate(scope, row) : null;
  }

  async findByIntent(
    scope: ContestScope,
    intentId: string,
  ): Promise<ContestRow | null> {
    const row = await this.prisma.participation_contests.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        intent_id: intentId,
      },
    });
    return row ? this.hydrate(scope, row) : null;
  }

  async findContest(
    scope: ContestScope,
    contestId: string,
  ): Promise<ContestRow | null> {
    const row = await this.prisma.participation_contests.findFirst({
      where: {
        id: contestId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
    });
    return row ? this.hydrate(scope, row) : null;
  }

  /**
   * Throws `INTENT_ALREADY_RECORDED` on an intent unique race (FR-003). The
   * contest row and its `participation.indicator.contested` audit row commit in
   * one transaction. The free-text reason is not copied into the audit payload.
   */
  async insertContest(scope: ContestScope, row: ContestRow): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.participation_contests.create({
          data: {
            id: row.id,
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            value_id: row.valueId,
            raised_by: row.raisedBy,
            reason: row.reason,
            intent_id: row.intentId,
            state: 'OPEN',
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: scope.tenantId,
            user_id: row.raisedBy,
            school_id: scope.organizationId,
            action: 'participation.indicator.contested',
            resource_type: 'participation_contest',
            resource_id: row.id,
            changes: { value_id: row.valueId, intent_id: row.intentId },
            status: 'success',
          },
        });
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

  /**
   * Compare-and-set from OPEN; NEEDS_INFO keeps the contest OPEN. The review and
   * its `participation.contest.reviewed` audit row commit in one transaction;
   * a lost compare-and-set writes no audit row.
   */
  async applyReview(
    scope: ContestScope,
    contestId: string,
    reviewerId: string,
    result: ContestReviewResult,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.participation_contests.updateMany({
        where: {
          id: contestId,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          state: 'OPEN',
        },
        data: {
          state: result.state,
          reviewed_by: result.state === 'REVIEWED' ? reviewerId : null,
          outcome: result.state === 'REVIEWED' ? result.outcome : null,
        },
      });
      if (updated.count !== 1) return false;
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: scope.tenantId,
          user_id: reviewerId,
          school_id: scope.organizationId,
          action: 'participation.contest.reviewed',
          resource_type: 'participation_contest',
          resource_id: contestId,
          changes: { state: result.state, outcome: result.outcome },
          status: 'success',
        },
      });
      return true;
    });
  }
}
