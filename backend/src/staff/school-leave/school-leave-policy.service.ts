import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../../audit/audit.service';
import { ErrorCode } from '../../common/errors/error-codes';
import { checkEffectiveAfter } from '../../common/graph-work-and-leave-policy-helper';
import { resolveTenantLocalDate } from '../../common/tenant-timezone.util';
import { PrismaService } from '../../prisma/prisma.service';
import {
  dateOnlyString,
  requestDigest,
  toDateOnly,
  workLeaveError,
} from '../work-leave/work-leave-access.helper';
import { effectivePolicy } from '../work-leave/work-leave-leave-policy.helper';
import type {
  SchoolLeaveDraftDto,
  SchoolLeavePublishDto,
} from './dto/school-leave.dto';
import {
  assertLive,
  intentDone,
  recordIntent,
  type SchoolLeaveActor,
} from './school-leave-live.helper';
import {
  latestVersion,
  lockPolicy,
  openDrafts,
  schoolOf,
} from './school-leave-policy.helper';
import { draftView, versionView } from './school-leave-view.helper';

/** J097: one person drafts the school's leave policy, another publishes it. */
@Injectable()
export class SchoolLeavePolicyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async read(actor: SchoolLeaveActor) {
    const where = schoolOf(actor);
    const today = await resolveTenantLocalDate(this.prisma, actor.tenantId);
    const inForce = await effectivePolicy(
      this.prisma,
      actor.tenantId,
      actor.actingSchoolId,
      today,
    );
    const latest = await latestVersion(this.prisma, actor);
    const drafts = await openDrafts(this.prisma, where, latest);
    const newest = drafts[0];
    const kinds = newest
      ? await this.prisma.leave_policy_draft_kinds.findMany({
          where: { ...where, draft_id: newest.id },
          orderBy: { code: 'asc' },
          take: 30,
        })
      : [];
    return {
      // A published version that starts later is shown as the latest one.
      published: versionView(inForce ?? latest),
      draft: newest
        ? draftView(
            newest,
            kinds,
            drafts.some((d) => d.drafted_by === actor.actorUserId),
          )
        : null,
    };
  }

  async draft(actor: SchoolLeaveActor, body: SchoolLeaveDraftDto) {
    const intent = {
      intentId: body.intent_id,
      act: 'leave.policy.draft',
      digest: requestDigest(body),
    };
    const codes = body.kinds.map((k) => k.code);
    if (new Set(codes).size !== codes.length)
      throw workLeaveError(ErrorCode.WORK_LEAVE_DECISION_INVALID);
    await this.prisma.$transaction(async (tx) => {
      await lockPolicy(tx, actor);
      await assertLive(tx, actor, 'employment.leave.policy.draft');
      if (await intentDone(tx, actor, intent)) return;
      const where = schoolOf(actor);
      const last = await tx.leave_policy_drafts.findFirst({
        where,
        orderBy: { revision: 'desc' },
      });
      const row = await tx.leave_policy_drafts.create({
        data: {
          ...where,
          revision: (last?.revision ?? 0) + 1,
          effective_from: toDateOnly(body.effective_from),
          drafted_by: actor.actorUserId,
          intent_id: body.intent_id,
        },
      });
      await tx.leave_policy_draft_kinds.createMany({
        data: body.kinds.map((k) => ({ ...where, draft_id: row.id, ...k })),
      });
      await recordIntent(tx, actor, { ...intent, subjectId: row.id });
      await this.record(tx, actor, 'leave.policy.drafted', row.id);
    });
    return this.read(actor);
  }

  async publish(actor: SchoolLeaveActor, body: SchoolLeavePublishDto) {
    const intent = {
      intentId: body.intent_id,
      act: 'leave.policy.publish',
      digest: requestDigest(body),
    };
    await this.prisma.$transaction(async (tx) => {
      await lockPolicy(tx, actor);
      await assertLive(tx, actor, 'employment.leave.policy.publish');
      if (await intentDone(tx, actor, intent)) return;
      const where = schoolOf(actor);
      const latest = await latestVersion(tx, actor);
      const drafts = await openDrafts(tx, where, latest);
      const newest = drafts[0];
      if (newest?.id !== body.draft_id || newest.revision !== body.revision)
        throw workLeaveError(ErrorCode.WORK_LEAVE_VERSION_STALE);
      if (drafts.some((d) => d.drafted_by === actor.actorUserId))
        throw workLeaveError(ErrorCode.WORK_LEAVE_SEPARATION_OF_DUTIES);
      const from = dateOnlyString(newest.effective_from);
      const before = latest ? dateOnlyString(latest.effective_from) : null;
      if (!checkEffectiveAfter(before, from).ok)
        throw workLeaveError(ErrorCode.WORK_LEAVE_EFFECTIVE_OVERLAP);
      const kinds = await tx.leave_policy_draft_kinds.findMany({
        where: { ...where, draft_id: newest.id },
        orderBy: { code: 'asc' },
        take: 30,
      });
      const row = await tx.leave_policy_versions.create({
        data: {
          ...where,
          version: (latest?.version ?? 0) + 1,
          effective_from: newest.effective_from,
          leave_types: kinds.map((k) => ({
            code: k.code,
            category: k.category,
            accrual_days: new Prisma.Decimal(k.days_per_year).toString(),
            half_days_allowed: k.half_days_allowed,
            notice_days: k.notice_days,
          })),
          source_ref: `leave-policy-draft:${newest.id}`,
          draft_revision: newest.revision,
          published_by: actor.actorUserId,
          intent_id: body.intent_id,
          request_digest: intent.digest,
        },
      });
      await recordIntent(tx, actor, { ...intent, subjectId: row.id });
      await this.record(tx, actor, 'leave.policy.published', row.id);
    });
    return this.read(actor);
  }

  private record(
    tx: Prisma.TransactionClient,
    actor: SchoolLeaveActor,
    resourceType: string,
    resourceId: string,
  ) {
    return this.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.actorUserId,
        action: 'CREATE',
        resourceType,
        resourceId,
        schoolId: actor.actingSchoolId,
      },
      { tx },
    );
  }
}
