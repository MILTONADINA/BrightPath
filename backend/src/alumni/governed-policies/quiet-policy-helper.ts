import type { Prisma } from '@prisma/client';
import { deny, unavailable, type Receipt } from './governed-policy-helper';
import type {
  PolicyActor,
  PolicyDeps,
  QuietValues,
} from './governed-policy.ports';

export function quietValues(value: Prisma.JsonValue): QuietValues {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    typeof value.timezone !== 'string' ||
    typeof value.startMinute !== 'number' ||
    typeof value.endMinute !== 'number' ||
    typeof value.effectiveFrom !== 'string' ||
    (value.effectiveUntil !== null && typeof value.effectiveUntil !== 'string')
  )
    unavailable('ALUMNI_POLICY_VALUES_INVALID');
  return {
    timezone: value.timezone,
    startMinute: value.startMinute,
    endMinute: value.endMinute,
    effectiveFrom: value.effectiveFrom,
    effectiveUntil: value.effectiveUntil,
  };
}

export function validateQuiet(input: QuietValues): QuietValues {
  try {
    new Intl.DateTimeFormat('en', { timeZone: input.timezone }).format();
  } catch {
    unavailable('ALUMNI_POLICY_TIMEZONE_INVALID');
  }
  if (
    !input.timezone.trim() ||
    !Number.isInteger(input.startMinute) ||
    !Number.isInteger(input.endMinute) ||
    input.startMinute < 0 ||
    input.startMinute > 1439 ||
    input.endMinute < 0 ||
    input.endMinute > 1439 ||
    input.startMinute === input.endMinute
  )
    unavailable('ALUMNI_POLICY_VALUES_INVALID');
  const from = new Date(input.effectiveFrom);
  const until =
    input.effectiveUntil === null ? null : new Date(input.effectiveUntil);
  if (
    !Number.isFinite(from.getTime()) ||
    (until && (!Number.isFinite(until.getTime()) || until <= from))
  )
    unavailable('ALUMNI_POLICY_WINDOW_INVALID');
  return {
    ...input,
    effectiveFrom: from.toISOString(),
    effectiveUntil: until?.toISOString() ?? null,
  };
}

/**
 * Only a school-named approver publishes, never their own draft. Both refusals
 * carry what a screen needs to prompt "invite and name an approver"; a
 * one-person school meets the self-approval one.
 */
export async function requireIndependentApprover(
  deps: PolicyDeps,
  actor: PolicyActor,
  draft: Pick<Receipt, 'actor_id'>,
) {
  const prompt = {
    prompt: 'INVITE_AND_NAME_APPROVER',
    family: 'alumni.quiet_hours',
    organizationId: actor.organizationId,
  };
  if (draft.actor_id === actor.userId)
    await deny(deps, actor, 'ALUMNI_POLICY_SELF_APPROVAL', prompt);
  if (
    !(await deps.ports.isNamedApprover(
      actor.organizationId,
      'alumni.quiet_hours',
      actor.userId,
    ))
  )
    await deny(deps, actor, 'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED', prompt);
}

/** A new version may replace one that has not started yet, never backdate one in force. */
export function assertPublishWindow(
  next: QuietValues,
  previous: Receipt | null,
  now: Date,
) {
  if (new Date(next.effectiveFrom) < now)
    unavailable('ALUMNI_POLICY_WINDOW_STALE');
  if (!previous) return;
  const from = new Date(quietValues(previous.payload).effectiveFrom);
  if (from <= now && new Date(next.effectiveFrom) <= from)
    unavailable('ALUMNI_POLICY_WINDOW_STALE');
}

/** The exact published version a reader or in-flight evaluation is bound to. */
export function publishedView(receipt: Receipt) {
  return {
    policyId: receipt.target_id,
    version: receipt.version_no,
    receiptId: receipt.id,
    ...quietValues(receipt.payload),
  };
}
