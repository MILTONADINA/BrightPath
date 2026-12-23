import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AttendanceNamedApprovers } from '../tertiary-attendance/tertiary-attendance-policy.helper';
import type {
  TertiaryDraftRuleDto,
  TertiaryPublishRuleDto,
  TertiaryRuleQueryDto,
} from './dto/tertiary-policy-rule.dto';
import {
  auditTertiary,
  replayOrConflict,
  tertiaryCursorArgs,
  tertiaryPage,
  tertiaryRequestDigest,
  withTertiarySchema,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import {
  lifecycleTransaction,
  lockSchool,
  requireNamedApprover,
} from './tertiary-lifecycle.helper';
import {
  publishRule,
  RULE_VIEW,
  ruleView,
} from './tertiary-rule-publish.helper';
import { assertRuleReadable } from './tertiary-rule-shape.helper';

const FAMILY = 'tertiary_attendance_rule';

/** SL-RULE: numbered drafts, published by a second school-named person. */
@Injectable()
export class TertiaryRuleLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: AttendanceNamedApprovers,
  ) {}

  draft(actor: TertiaryActor, dto: TertiaryDraftRuleDto) {
    return withTertiarySchema(async () => {
      await requireNamedApprover(this.approvers, actor, FAMILY);
      const rule = dto.rule as Prisma.InputJsonObject;
      assertRuleReadable(dto.kind, rule as Prisma.JsonObject);
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
      };
      const digest = tertiaryRequestDigest(dto);
      return lifecycleTransaction(this.prisma, async (tx) => {
        await requireNamedApprover(this.approvers, actor, FAMILY, tx);
        await lockSchool(tx, actor);
        const rules = tx.tertiary_attendance_policy_rules;
        const stored = await rules.findFirst({
          where: { ...scope, draft_intent_id: dto.intent_id },
          select: { ...RULE_VIEW, draft_digest: true },
        });
        const replay = replayOrConflict(
          stored && { ...stored, request_digest: stored.draft_digest ?? '' },
          digest,
        );
        if (replay) return ruleView(replay);
        const scopeRef = dto.scope_ref ?? null;
        const head = await rules.findFirst({
          where: { ...scope, kind: dto.kind, scope_ref: scopeRef },
          orderBy: { version_no: 'desc' },
          select: { version_no: true },
        });
        const row = await rules.create({
          data: {
            ...scope,
            kind: dto.kind,
            scope_ref: scopeRef,
            version_no: (head?.version_no ?? 0) + 1,
            status: 'DRAFT',
            rule,
            drafted_by: actor.userId,
            draft_intent_id: dto.intent_id,
            draft_digest: digest,
          },
          select: RULE_VIEW,
        });
        await auditTertiary(
          tx,
          actor,
          'tertiary.policy_rule.draft',
          'tertiary_attendance_policy_rule',
          row.id,
          { kind: dto.kind, version_no: row.version_no },
        );
        return ruleView(row);
      });
    });
  }

  publish(actor: TertiaryActor, ruleId: string, dto: TertiaryPublishRuleDto) {
    return withTertiarySchema(async () => {
      await requireNamedApprover(this.approvers, actor, FAMILY);
      return publishRule(this.prisma, actor, ruleId, dto, (tx) =>
        requireNamedApprover(this.approvers, actor, FAMILY, tx),
      );
    });
  }

  list(actor: TertiaryActor, query: TertiaryRuleQueryDto) {
    return withTertiarySchema(async () => {
      await requireNamedApprover(this.approvers, actor, FAMILY);
      const limit = query.limit ?? 25;
      const window = tertiaryCursorArgs(limit, query.cursor);
      const rows = await this.prisma.tertiary_attendance_policy_rules.findMany({
        where: {
          tenant_id: actor.tenantId,
          organization_id: actor.organizationId,
          ...(query.kind ? { kind: query.kind } : {}),
        },
        select: RULE_VIEW,
        ...window,
        take: window.take,
      });
      const page = tertiaryPage(rows.map(ruleView), limit);
      return { ...page, pagination: 'LIVE_KEYSET' };
    });
  }
}
