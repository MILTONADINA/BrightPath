import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import { loadActorRelationships } from './university-research-access.helper';
import { intentConflict } from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import { intentDigest } from './university-research-reminders-db.helper';
import {
  compareToSchoolDeadline,
  evaluateSchoolInterval,
  intervalNeedsRuleReview,
} from './research-school-time.helper';
import {
  hasRegistrarScope,
  intervalInvalid,
  latestTimeZonePolicy,
  noTimeZonePolicy,
} from './university-research-calendar.helper';
import type { RecordCalendarIntervalDto } from './dto/university-research-calendar.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchCalendarService - FR-023 / US-77.7. A defence or deadline interval is
 * stored as absolute instants plus the school timezone and rule version, with the
 * school-local start and end days it was compared on. Deadline state is decided on
 * the school-local calendar day, never on UTC midnight.
 */
@Injectable()
export class UniversityResearchCalendarService {
  constructor(private readonly prisma: PrismaService) {}

  async recordInterval(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: RecordCalendarIntervalDto,
  ) {
    const { tenantId, userId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    if (dto.kind === 'defence') {
      if (!hasRegistrarScope(context, project.organizationId))
        throw authorityMissing('registrar scope');
    } else {
      const relationships = await loadActorRelationships(
        this.prisma,
        context,
        project,
      );
      if (!relationships.some((r) => r.kind === 'supervisor_assigned'))
        throw authorityMissing('supervisor relationship');
    }
    const policy = await latestTimeZonePolicy(
      this.prisma,
      tenantId,
      project.organizationId,
    );
    if (!policy) throw noTimeZonePolicy();
    const verdict = evaluateSchoolInterval({
      startsAt: dto.starts_at,
      endsAt: dto.ends_at,
      timezone: policy.timezone,
      timezoneRuleVersion: policy.timezone_rule_version,
    });
    if (!verdict.ok) throw intervalInvalid(verdict.reason);

    const digest = intentDigest([
      project.id,
      dto.kind,
      dto.starts_at,
      dto.ends_at,
      policy.id,
    ]);
    const committed = await this.prisma.research_calendar_intervals.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return committed;
    }
    try {
      return await this.prisma.$transaction(async (tx: Db) => {
        const created = await tx.research_calendar_intervals.create({
          data: {
            tenant_id: tenantId,
            organization_id: project.organizationId,
            project_id: project.id,
            kind: dto.kind,
            starts_at: new Date(dto.starts_at),
            ends_at: new Date(dto.ends_at),
            timezone: policy.timezone,
            timezone_rule_version: policy.timezone_rule_version,
            start_day: new Date(verdict.startDay),
            end_day: new Date(verdict.endDay),
            intent_id: dto.intent_id,
            intent_digest: digest,
            recorded_by: userId,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.calendar_interval.recorded',
            resource_type: 'research_calendar_interval',
            resource_id: created.id,
            school_id: project.organizationId,
            changes: { kind: dto.kind, end_day: verdict.endDay },
            status: 'success',
          },
        });
        return created;
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }

  /** The latest deadline's state on the school-local day, flagged if the rule changed. */
  async deadlineState(
    context: UniversityAuthorizationContext,
    projectId: string,
  ) {
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const relationships = await loadActorRelationships(
      this.prisma,
      context,
      project,
    );
    if (
      !hasRegistrarScope(context, project.organizationId) &&
      !relationships.some((r) => r.kind === 'supervisor_assigned')
    )
      throw authorityMissing('supervisor or registrar relationship');
    const interval = await this.prisma.research_calendar_intervals.findFirst({
      where: {
        tenant_id: context.tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        kind: 'deadline',
      },
      orderBy: { recorded_at: 'desc' },
    });
    if (!interval)
      throw new NotFoundException('No deadline is recorded for this project');
    const policy = await latestTimeZonePolicy(
      this.prisma,
      context.tenantId,
      project.organizationId,
    );
    if (!policy) throw noTimeZonePolicy();
    const deadlineDay = interval.end_day.toISOString().slice(0, 10);
    return {
      interval_id: interval.id,
      deadline_day: deadlineDay,
      state: compareToSchoolDeadline(Date.now(), deadlineDay, policy.timezone),
      rule_review_required: intervalNeedsRuleReview(
        interval.timezone_rule_version,
        policy.timezone_rule_version,
      ),
    };
  }
}

function authorityMissing(pendingDecision: string): DomainException {
  return new DomainException(
    ErrorCode.RESEARCH_AUTHORITY_MISSING,
    'The caller holds no relationship for this calendar action',
    { pendingDecision },
  );
}
