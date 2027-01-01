import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { refusedWhole } from '../purchases/purchase-access.helper';
import type { TertiaryPublishRuleDto } from './dto/tertiary-rule-lifecycle.dto';
import {
  auditTertiary,
  replayOrConflict,
  rethrowTertiaryUnique,
  tertiaryNotFound,
  tertiaryRequestDigest,
  tertiaryStateConflict,
} from './tertiary-attendance-decisions.helper';
import {
  requireRuleAuthority,
  type RuleActor,
} from './tertiary-rule-authority.helper';
import { RULE_VIEW_SELECT, ruleView } from './tertiary-rule-view.helper';

/**
 * Publishes the newest draft, in the version that was read, by a person who did
 * not write it. The version it follows ends where this one starts, so a
 * decision already recorded keeps the version it was made under.
 */
export function publishRule(
  prisma: PrismaService,
  actor: RuleActor,
  draftId: string,
  dto: TertiaryPublishRuleDto,
) {
  const digest = tertiaryRequestDigest({
    act: 'publish',
    actor: actor.userId,
    school: actor.organizationId,
    draft: draftId.toLowerCase(),
    version: dto.version_no,
    reason: dto.reason,
  });
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  return refusedWhole(() =>
    prisma.$transaction(async (tx) => {
      await requireRuleAuthority(prisma, tx, actor);
      const rules = tx.tertiary_attendance_policy_rules;
      const stored = await rules.findFirst({
        where: { tenant_id: actor.tenantId, publish_intent_id: dto.intent_id },
        select: { ...RULE_VIEW_SELECT, publish_digest: true },
      });
      const replay = replayOrConflict(
        stored && { ...stored, request_digest: stored.publish_digest ?? '' },
        digest,
      );
      if (replay) return ruleView(replay);
      const draft = await rules.findFirst({
        where: { ...scope, id: draftId },
        select: RULE_VIEW_SELECT,
      });
      if (!draft) throw tertiaryNotFound();
      if (draft.status !== 'DRAFT' || !draft.drafted_by)
        throw tertiaryStateConflict('Only a draft can be published');
      if (draft.drafted_by === actor.userId)
        throw tertiaryStateConflict(
          'Nobody publishes their own draft. Ask another named approver.',
        );
      const series = { ...scope, kind: draft.kind, scope_ref: draft.scope_ref };
      const head = await rules.findFirst({
        where: series,
        orderBy: { version_no: 'desc' },
        select: { version_no: true },
      });
      if (
        draft.version_no !== dto.version_no ||
        head?.version_no !== draft.version_no
      )
        throw tertiaryStateConflict('A newer draft exists; review that one');
      const now = await databaseNow(tx);
      if (!now) throw tertiaryStateConflict('The database time is unavailable');
      await rules.updateMany({
        where: { ...series, status: 'APPROVED', effective_to: null },
        data: { effective_to: now },
      });
      const changed = await rules
        .updateMany({
          where: { ...scope, id: draftId, status: 'DRAFT' },
          data: {
            status: 'APPROVED',
            approved_by: actor.userId,
            approved_at: now,
            effective_from: now,
            publish_intent_id: dto.intent_id,
            publish_digest: digest,
            publish_reason: dto.reason,
          },
        })
        .catch((error) =>
          rethrowTertiaryUnique(error, 'This intent was already used'),
        );
      if (changed.count !== 1)
        throw tertiaryStateConflict('This draft was already published');
      await auditTertiary(
        tx,
        actor,
        'tertiary.attendance_rule.publish',
        'tertiary_attendance_policy_rule',
        draftId,
        { kind: draft.kind, version_no: draft.version_no },
      );
      return ruleView({
        ...draft,
        status: 'APPROVED',
        approved_by: actor.userId,
        effective_from: now,
        effective_to: null,
      });
    }),
  );
}
