import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { TertiaryPublishRuleDto } from './dto/tertiary-policy-rule.dto';
import {
  auditTertiary,
  tertiaryNotFound,
  tertiaryStateConflict,
  type TertiaryActor,
} from './tertiary-attendance-decisions.helper';
import {
  databaseNow,
  lifecycleTransaction,
  lockSchool,
  requireAnotherPerson,
} from './tertiary-lifecycle.helper';
import { TERTIARY_RULE_KINDS } from './tertiary-policy-rules.helper';
import { assertRuleReadable } from './tertiary-rule-shape.helper';

export const RULE_VIEW = {
  id: true,
  kind: true,
  scope_ref: true,
  version_no: true,
  status: true,
  rule: true,
  drafted_by: true,
  approved_by: true,
  effective_from: true,
  effective_to: true,
} as const;

export function ruleView(row: {
  id: string;
  kind: string;
  scope_ref: string | null;
  version_no: number;
  status: string;
  rule: Prisma.JsonValue;
  drafted_by: string | null;
  approved_by: string | null;
  effective_from: Date | null;
  effective_to: Date | null;
}) {
  return {
    id: row.id,
    kind: row.kind,
    scope_ref: row.scope_ref,
    version_no: row.version_no,
    status: row.status,
    rule: row.rule,
    drafted_by: row.drafted_by,
    approved_by: row.approved_by,
    effective_from: row.effective_from,
    effective_to: row.effective_to,
  };
}

/**
 * SL-RULE: publication under the school lock. The successor starts now or later,
 * never before the version it follows, whose window then ends where it starts.
 */
export function publishRule(
  prisma: PrismaService,
  actor: TertiaryActor,
  ruleId: string,
  dto: TertiaryPublishRuleDto,
  authorize: (tx: Prisma.TransactionClient) => Promise<void>,
) {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  return lifecycleTransaction(prisma, async (tx) => {
    await authorize(tx);
    await lockSchool(tx, actor);
    const rules = tx.tertiary_attendance_policy_rules;
    const replay = await rules.findFirst({
      where: { ...scope, publish_intent_id: dto.intent_id },
      select: { ...RULE_VIEW, publish_reason: true },
    });
    if (replay) {
      if (
        replay.id !== ruleId ||
        replay.approved_by !== actor.userId ||
        replay.publish_reason !== dto.reason ||
        (dto.effective_from !== undefined &&
          replay.effective_from?.getTime() !==
            new Date(dto.effective_from).getTime())
      )
        throw tertiaryStateConflict('This intent_id was already used');
      return ruleView(replay);
    }
    const draft = await rules.findFirst({
      where: { ...scope, id: ruleId },
      select: RULE_VIEW,
    });
    if (!draft) throw tertiaryNotFound();
    if (draft.status !== 'DRAFT' || !draft.drafted_by)
      throw tertiaryStateConflict('Only a draft can be published');
    requireAnotherPerson(
      actor.userId,
      draft.drafted_by,
      'tertiary_attendance_rule',
    );
    const kind = TERTIARY_RULE_KINDS.find((k) => k === draft.kind);
    if (!kind) throw tertiaryStateConflict('Unknown rule kind');
    assertRuleReadable(kind, draft.rule);
    const current = await rules.findFirst({
      where: {
        ...scope,
        kind,
        scope_ref: draft.scope_ref,
        status: 'APPROVED',
      },
      orderBy: { version_no: 'desc' },
      select: {
        id: true,
        version_no: true,
        effective_from: true,
        effective_to: true,
      },
    });
    const now = await databaseNow(tx);
    const from = dto.effective_from ? new Date(dto.effective_from) : now;
    if (from < now)
      throw tertiaryStateConflict('A rule cannot take effect in the past');
    if (current && current.version_no > draft.version_no)
      throw tertiaryStateConflict('A later version is already published');
    if (current?.effective_from && current.effective_from >= from)
      throw tertiaryStateConflict(
        'The successor must take effect after the version it follows',
      );
    if (current && (!current.effective_to || current.effective_to > from)) {
      const closed = await rules.updateMany({
        where: { id: current.id, ...scope, status: 'APPROVED' },
        data: { effective_to: from },
      });
      if (closed.count !== 1)
        throw tertiaryStateConflict('The version in force changed');
    }
    const published = await rules.updateMany({
      where: { id: ruleId, ...scope, status: 'DRAFT' },
      data: {
        status: 'APPROVED',
        approved_by: actor.userId,
        approved_at: now,
        effective_from: from,
        publish_intent_id: dto.intent_id,
        publish_reason: dto.reason,
      },
    });
    if (published.count !== 1)
      throw tertiaryStateConflict('This draft was already published');
    await auditTertiary(
      tx,
      actor,
      'tertiary.policy_rule.publish',
      'tertiary_attendance_policy_rule',
      ruleId,
      { kind, version_no: draft.version_no, superseded: current?.id ?? null },
    );
    const after = await rules.findFirst({
      where: { ...scope, id: ruleId },
      select: RULE_VIEW,
    });
    if (!after) throw tertiaryNotFound();
    return ruleView(after);
  });
}
