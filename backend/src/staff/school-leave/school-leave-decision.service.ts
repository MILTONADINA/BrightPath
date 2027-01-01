import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import {
  WORK_LEAVE_GRANTS,
  type WorkLeaveGrantPort,
} from '../../common/capabilities/work-and-leave.capabilities';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import {
  dateOnlyString,
  notFound,
  requestDigest,
  workLeaveError,
} from '../work-leave/work-leave-access.helper';
import type { WorkLeaveDecisionDto } from '../work-leave/dto/work-leave-leave.dto';
import { decideLeave } from '../work-leave/work-leave-leave-decision.helper';
import { policyType } from '../work-leave/work-leave-leave-policy.helper';
import { UNCONFIGURED_WORK_LEAVE_PORTS } from '../work-leave/work-leave-ports';
import { daysLeft } from './school-leave-balance.helper';
import { leaveConflicts } from './school-leave-conflicts.helper';
import {
  assertLive,
  intentDone,
  recordIntent,
  type SchoolLeaveActor,
} from './school-leave-live.helper';
import { requestView } from './school-leave-view.helper';

const PAGE = 25;

/** J097: the requests of the acting school waiting for a decision. */
@Injectable()
export class SchoolLeaveDecisionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(WORK_LEAVE_GRANTS) private readonly grants: WorkLeaveGrantPort,
  ) {}

  /** Never the reader's own request. Keyset by id. */
  async pending(actor: SchoolLeaveActor, cursor?: string) {
    const rows = await this.prisma.leave_requests.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.actingSchoolId,
        state: { in: ['REQUESTED', 'APPEALED'] },
        policy_version_id: { not: null },
        requester_user_id: { notIn: [actor.actorUserId] },
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    });
    const page = rows.slice(0, PAGE);
    const people = await this.prisma.profiles.findMany({
      where: {
        tenant_id: actor.tenantId,
        id: { in: page.map((r) => r.requester_user_id) },
      },
      select: { id: true, full_name: true },
    });
    const appeals = await this.prisma.leave_intents.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.actingSchoolId,
        act: 'leave.appeal',
        subject_id: { in: page.map((r) => r.id) },
      },
      orderBy: { created_at: 'asc' },
    });
    const grounds = new Map(appeals.map((a) => [a.subject_id, a.note]));
    const names = new Map(people.map((p) => [p.id, p.full_name]));
    return {
      items: page.map((r) => ({
        ...requestView(r),
        staff_name: names.get(r.requester_user_id) ?? 'Name not recorded',
        reason: r.reason,
        appeal_grounds:
          r.state === 'APPEALED' ? (grounds.get(r.id) ?? null) : null,
      })),
      next_cursor: rows.length > PAGE ? page[page.length - 1].id : null,
    };
  }

  async decide(
    actor: SchoolLeaveActor,
    requestId: string,
    body: WorkLeaveDecisionDto,
  ) {
    const intent = {
      intentId: body.intent_id,
      act: 'leave.decide',
      digest: requestDigest({ requestId, ...body }),
      subjectId: requestId,
    };
    const request = await this.prisma.leave_requests.findFirst({
      where: {
        id: requestId,
        tenant_id: actor.tenantId,
        organization_id: actor.actingSchoolId,
      },
    });
    if (!request) throw notFound();
    if (!(await intentDone(this.prisma, actor, intent)))
      await this.refuseSameAppealDecider(actor, request);
    const policy = request.policy_version_id
      ? await this.prisma.leave_policy_versions.findFirst({
          where: {
            id: request.policy_version_id,
            tenant_id: actor.tenantId,
            organization_id: actor.actingSchoolId,
          },
        })
      : null;
    const kind = policyType(policy, request.leave_type_code);
    const decided = await decideLeave(
      {
        prisma: this.prisma,
        audit: this.audit,
        grants: this.grants,
        ports: {
          ...UNCONFIGURED_WORK_LEAVE_PORTS,
          conflicts: leaveConflicts(this.prisma),
        },
      },
      actor,
      requestId,
      body,
      {
        underLock: async (tx) => {
          await assertLive(tx, actor, 'employment.leave.decide');
          const conflicted = await leaveConflicts(tx).isConflicted(
            actor.tenantId,
            actor.actorUserId,
            request.staff_id,
            'LEAVE_DECISION',
          );
          if (conflicted !== false)
            throw workLeaveError(ErrorCode.WORK_LEAVE_CONFLICT_OF_INTEREST);
          await recordIntent(tx, actor, intent);
        },
        available: (tx) =>
          daysLeft(tx, {
            tenantId: actor.tenantId,
            staffId: request.staff_id,
            typeCode: request.leave_type_code,
            year: dateOnlyString(request.start_date).slice(0, 4),
            daysPerYear: kind?.accrual_days ?? '0',
            excludeRequestId: request.id,
          }),
      },
    );
    return {
      id: decided.id,
      leave_request_id: decided.leave_request_id,
      outcome: decided.outcome,
      approved_days: decided.approved_days,
    };
  }

  /** An appeal is decided by another person than the appealed decision. */
  private async refuseSameAppealDecider(
    actor: SchoolLeaveActor,
    request: { id: string; state: string },
  ) {
    if (request.state !== 'APPEALED') return;
    const before = await this.prisma.leave_decisions.findFirst({
      where: {
        tenant_id: actor.tenantId,
        leave_request_id: request.id,
        decided_by: actor.actorUserId,
      },
    });
    if (before) throw workLeaveError(ErrorCode.WORK_LEAVE_SEPARATION_OF_DUTIES);
  }
}
