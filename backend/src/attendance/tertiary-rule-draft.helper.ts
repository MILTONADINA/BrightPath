import type { Prisma } from '@prisma/client';
import { programmeInSchool } from '../institution-rules/academic-programme.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { refusedWhole } from '../purchases/purchase-access.helper';
import type { LifecycleKind } from './dto/tertiary-rule-lifecycle.dto';
import {
  auditTertiary,
  replayOrConflict,
  rethrowTertiaryUnique,
  tertiaryNotFound,
  tertiaryRequestDigest,
} from './tertiary-attendance-decisions.helper';
import {
  requireRuleAuthority,
  type RuleActor,
} from './tertiary-rule-authority.helper';
import { RULE_VIEW_SELECT, ruleView } from './tertiary-rule-view.helper';

export interface RuleDraft {
  intentId: string;
  kind: LifecycleKind;
  /** The programme of an ELIGIBILITY rule; null for the school's definition. */
  programmeId: string | null;
  rule: Prisma.InputJsonObject;
}

/** The next numbered draft. The intent keeps person, school, act and content. */
export function draftRule(
  prisma: PrismaService,
  actor: RuleActor,
  draft: RuleDraft,
) {
  const digest = tertiaryRequestDigest({
    act: 'draft',
    actor: actor.userId,
    school: actor.organizationId,
    kind: draft.kind,
    programme: draft.programmeId,
    rule: draft.rule,
  });
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  return refusedWhole(() =>
    prisma.$transaction(async (tx) => {
      await requireRuleAuthority(prisma, tx, actor);
      const rules = tx.tertiary_attendance_policy_rules;
      // Tenant-wide, as the key is: the same intent at another school is refused.
      const stored = await rules.findFirst({
        where: { tenant_id: actor.tenantId, draft_intent_id: draft.intentId },
        select: { ...RULE_VIEW_SELECT, draft_digest: true },
      });
      const replay = replayOrConflict(
        stored && { ...stored, request_digest: stored.draft_digest ?? '' },
        digest,
      );
      if (replay) return ruleView(replay);
      if (
        draft.programmeId &&
        !(await programmeInSchool(
          tx,
          {
            tenantId: actor.tenantId,
            organizationId: actor.organizationId,
          },
          draft.programmeId,
        ))
      )
        throw tertiaryNotFound();
      const head = await rules.findFirst({
        where: { ...scope, kind: draft.kind, scope_ref: draft.programmeId },
        orderBy: { version_no: 'desc' },
        select: { version_no: true },
      });
      const row = await rules
        .create({
          data: {
            ...scope,
            kind: draft.kind,
            scope_ref: draft.programmeId,
            version_no: (head?.version_no ?? 0) + 1,
            status: 'DRAFT',
            rule: draft.rule,
            drafted_by: actor.userId,
            draft_intent_id: draft.intentId,
            draft_digest: digest,
          },
          select: RULE_VIEW_SELECT,
        })
        .catch((error) =>
          rethrowTertiaryUnique(error, 'Another draft was saved; reload'),
        );
      await auditTertiary(
        tx,
        actor,
        'tertiary.attendance_rule.draft',
        'tertiary_attendance_policy_rule',
        row.id,
        { kind: draft.kind, version_no: row.version_no },
      );
      return ruleView(row);
    }),
  );
}
