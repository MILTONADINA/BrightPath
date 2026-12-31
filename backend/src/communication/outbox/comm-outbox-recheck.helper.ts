import type { PrismaService } from '../../prisma/prisma.service';
import {
  consentedPairs,
  guardianRecordsOfAccounts,
} from '../guardian-account-consent.helper';
import {
  isOutboxRowRestricted,
  resolveOutboxBody,
} from './comm-dispatch-effect-authority.helper';
import { budgetVerdictForRow } from './comm-outbox-reserve.helper';
import { ACTIVE_STATES } from '../recipient-link-rules.helper';
import { findBlockedRecipientIds } from '../user-block-rules.helper';
import { findCurrentPreference } from '../comm-preference-rules.helper';
import { dropExplicitSmsOptOuts } from '../sms/sms-consent.helper';
import { findActiveSmsBudget } from '../sms/sms-budget.helper';
import {
  createSmsDispatchContext,
  reserveSmsDispatch,
} from '../sms/sms-dispatch-governance.helper';
import {
  BUDGET_IN_FLIGHT_DEFERRED,
  OUTBOX_LEASE_MS,
  SUPPRESS_BLOCKED,
  SUPPRESS_BUDGET,
  SUPPRESS_ENTITLEMENT,
  SUPPRESS_LEARNER_SCOPE,
  SUPPRESS_OPTED_OUT,
  SUPPRESS_PREFERENCE,
  SUPPRESS_RECIPIENT,
  SUPPRESS_RELATIONSHIP,
} from './comm-outbox-rules.helper';
import { SUPPRESS_MODERATION_RESTRICTED } from '../moderation/comm-moderation-restriction-enforce.helper';
import {
  checkQuietHours,
  QUIET_HOURS_DEFERRED,
} from '../cross-cutting/comm-quiet-hours.helper';

export interface ClaimedOutboxRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  purpose: string;
  recipient_relationship_id: string;
  body: string | null;
  generation: number;
  enqueued_by: string;
  effect_id: string;
  /** FR-010/FR-023: the conversation message this row delivers, when the row carries one. */
  message_id?: string | null;
  /** FR-023: the recipient operation this row's outcome is written back to. */
  recipient_operation_id?: string | null;
  /** FR-023: the budget version this row's segments were reserved under. */
  budget_version?: number;
}

/**
 * A failed recheck suppresses the row, except a deferral (deferUntil set), for quiet
 * hours or for a budget count that a send in flight leaves undecided: the row returns
 * to the queue until then and is rechecked in full again.
 */
export type OutboxRecheck =
  | { ok: true; phone: string; body: string }
  | { ok: false; reason: string; deferUntil?: Date };

type RecheckClient = Pick<
  PrismaService,
  | 'comm_recipient_relationships'
  | 'students'
  | 'guardians'
  | 'comm_user_blocks'
  | 'communication_sms_budget_policies'
  | 'communication_provider_acceptances'
  | 'comm_outbox'
  | 'comm_messages'
  | 'tenants'
  | '$queryRaw'
  | 'message_opt_ins'
  | 'comm_preferences'
  | 'parental_consents'
  | 'comm_quiet_hours_policies'
  | 'comm_moderation_restrictions'
  | 'comm_moderation_steps'
>;

/**
 * features/feature-09 FR-023 + FR-015 + FR-012 + FR-001 + FR-017. Every mutable gate
 * is rechecked from current data immediately before the provider effect: the relationship
 * is still current for the row's fixed purpose and inside its effective interval (not
 * revoked, disputed or ended), the learner is still in the row's school, the address
 * is still an opted-in guardian, no explicit opt-out applies, the sender and recipient
 * do not block each other (per recipient: only this recipient is suppressed), a budget
 * still covers now and still admits the message, and the plan entitlement still admits
 * one send, and no moderation restriction in force withholds the row's message (when
 * it carries one) or bars its sender from that conversation (FR-010). Quiet hours
 * (FR-026 AC-006) are evaluated in the school time zone before the budget and
 * entitlement gates. The first failing gate names the suppression reason; no gate is
 * skipped. Every retry (a requeued lease, a quiet-hours deferral)
 * reaches the effect only through this function, so a retry effect is never sent on
 * a stale decision.
 */
export async function recheckOutboxRow(
  prisma: RecheckClient,
  row: ClaimedOutboxRow,
  now: Date,
): Promise<OutboxRecheck> {
  const tenantId = row.tenant_id;
  // FR-010/FR-023: a restriction in force is never delivered past; an undecidable
  // restriction lookup suppresses too (fail closed).
  if (await isOutboxRowRestricted(prisma, row, now)) {
    return { ok: false, reason: SUPPRESS_MODERATION_RESTRICTED };
  }
  const body = await resolveOutboxBody(prisma, row);
  if (!body) return { ok: false, reason: 'AUTHORITY_NOT_CURRENT' };
  const link = await prisma.comm_recipient_relationships.findFirst({
    where: {
      id: row.recipient_relationship_id,
      tenant_id: tenantId,
      purpose: row.purpose,
      state: { in: ACTIVE_STATES },
      effective_from: { lte: now },
      OR: [{ effective_to: null }, { effective_to: { gt: now } }],
    },
    select: { learner_ref: true, person_ref: true },
  });
  if (!link) return { ok: false, reason: SUPPRESS_RELATIONSHIP };

  const learner = await prisma.students.findFirst({
    where: {
      id: link.learner_ref,
      tenant_id: tenantId,
      organization_id: row.organization_id,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!learner) return { ok: false, reason: SUPPRESS_LEARNER_SCOPE };

  const guardian = await prisma.guardians.findFirst({
    where: { id: link.person_ref, tenant_id: tenantId },
    select: { user_id: true, phone_primary: true, sms_opt_in: true },
  });
  if (!guardian) return { ok: false, reason: SUPPRESS_RECIPIENT };
  // FR-030: opt-in and preference are decided for the whole account.
  const records = guardian.user_id
    ? await guardianRecordsOfAccounts(prisma, tenantId, [guardian.user_id])
    : [];
  if (!guardian.sms_opt_in || !records || records.some((r) => !r.sms_opt_in)) {
    return { ok: false, reason: SUPPRESS_OPTED_OUT };
  }

  const kept = await dropExplicitSmsOptOuts(
    prisma,
    tenantId,
    [{ phone: guardian.phone_primary, userId: guardian.user_id }],
    'routine',
  );
  if (kept.length === 0) return { ok: false, reason: SUPPRESS_OPTED_OUT };

  // FR-012: the person's current purpose-and-channel preference. A withdrawal or
  // opt-out takes effect at the provider effect even for an already queued job. No
  // mandatory-notice basis is admitted yet, so an opt-out always suppresses.
  for (const person of new Set([
    link.person_ref,
    ...records.map((r) => r.id),
  ])) {
    const preference = await findCurrentPreference(
      prisma,
      tenantId,
      person,
      row.purpose,
      'sms',
      now,
    );
    if (preference?.state === 'opted_out') {
      return { ok: false, reason: SUPPRESS_PREFERENCE };
    }
  }

  // The parent's `communication` consent for this learner: never answered is not
  // consented, so a guardian with no account is not sent to either.
  const consented = guardian.user_id
    ? await consentedPairs(prisma, tenantId, [
        { userId: guardian.user_id, learnerId: link.learner_ref },
      ])
    : new Set<string>();
  if (consented.size === 0) return { ok: false, reason: SUPPRESS_OPTED_OUT };

  if (guardian.user_id) {
    const blocked = await findBlockedRecipientIds(
      prisma,
      tenantId,
      row.enqueued_by,
      [guardian.user_id],
    );
    if (blocked.has(guardian.user_id)) {
      return { ok: false, reason: SUPPRESS_BLOCKED };
    }
  }

  // FR-026 AC-006: quiet hours in the school's own time zone, from its signed policy.
  // Checked before the entitlement reservation so a deferral consumes nothing.
  const window = await checkQuietHours(prisma, row, 'sms', now);
  if (window.kind === 'suppress') return { ok: false, reason: window.reason };
  if (window.kind === 'defer') {
    return {
      ok: false,
      reason: QUIET_HOURS_DEFERRED,
      deferUntil: window.resumeAt,
    };
  }

  const policy = await findActiveSmsBudget(prisma, tenantId, now);
  const budget = policy
    ? await budgetVerdictForRow(prisma, tenantId, policy, row, body)
    : 'refused';
  if (budget === 'refused') return { ok: false, reason: SUPPRESS_BUDGET };
  if (budget === 'undecided') {
    // The in-flight row is settled, or reclaimable as indeterminate, by then.
    return {
      ok: false,
      reason: BUDGET_IN_FLIGHT_DEFERRED,
      deferUntil: new Date(now.getTime() + OUTBOX_LEASE_MS),
    };
  }

  const entitlement = await reserveSmsDispatch(
    prisma,
    tenantId,
    1,
    createSmsDispatchContext({
      actorId: row.enqueued_by,
      actorKind: 'system_notification',
      audience: 'send',
    }),
  );
  if (!entitlement.allowed) {
    return { ok: false, reason: entitlement.reason ?? SUPPRESS_ENTITLEMENT };
  }
  return { ok: true, phone: guardian.phone_primary, body };
}
