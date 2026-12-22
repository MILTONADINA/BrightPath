import type { Prisma } from '@prisma/client';
import type {
  PolicyActor,
  PolicyDeps,
  PolicyEvidence,
  QuietValues,
} from './governed-policy.ports';
import {
  admitted,
  appendReceipt,
  deny,
  scopeOf,
  unavailable,
} from './governed-policy-helper';

function quietValues(value: Prisma.JsonValue): QuietValues {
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

function validateQuiet(input: QuietValues): QuietValues {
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

/** School supplies every value. No published policy means explicitly unavailable. */
export class AlumniQuietHoursService {
  constructor(private readonly deps: PolicyDeps) {}

  async propose(actor: PolicyActor, input: PolicyEvidence & QuietValues) {
    await admitted(this.deps, actor, 'alumni.quiet_hours.propose');
    if (!(await this.deps.ports.canPreparePolicy(actor)))
      await deny(this.deps, actor, 'ALUMNI_POLICY_PREPARER_REQUIRED');
    const payload = validateQuiet({
      timezone: input.timezone,
      startMinute: input.startMinute,
      endMinute: input.endMinute,
      effectiveFrom: input.effectiveFrom,
      effectiveUntil: input.effectiveUntil,
    });
    return appendReceipt(
      this.deps,
      actor,
      {
        ...input,
        stream: `quiet-draft:${input.intentId}`,
        operation: 'QUIET_PROPOSE',
        expectedVersion: 0,
        subjectId: actor.userId,
        payload: { ...payload },
      },
      () => Promise.resolve(null),
    );
  }

  async publish(
    actor: PolicyActor,
    input: PolicyEvidence & { proposalId: string; expectedVersion: number },
    now = new Date(),
  ) {
    await admitted(this.deps, actor, 'alumni.quiet_hours.publish');
    const scope = scopeOf(actor);
    const draft =
      await this.deps.prisma.alumni_governed_policy_receipts.findFirst({
        where: { ...scope, id: input.proposalId, operation: 'QUIET_PROPOSE' },
      });
    if (!draft) return deny(this.deps, actor, 'RESOURCE_NOT_FOUND');
    if (draft.actor_id === actor.userId)
      return deny(this.deps, actor, 'ALUMNI_POLICY_SELF_APPROVAL');
    if (
      !(await this.deps.ports.isNamedApprover(
        actor.organizationId,
        'alumni.quiet_hours',
        actor.userId,
      ))
    )
      return deny(this.deps, actor, 'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED');
    const values = validateQuiet(quietValues(draft.payload));
    return appendReceipt(
      this.deps,
      actor,
      {
        ...input,
        stream: 'quiet',
        operation: 'QUIET_PUBLISH',
        subjectId: draft.actor_id,
        payload: { ...values, proposalId: draft.id },
      },
      async (tx, previous) => {
        // Never backdate publication or change evaluations retained under an earlier version.
        if (
          new Date(values.effectiveFrom) < now ||
          (previous &&
            values.effectiveFrom <= quietValues(previous.payload).effectiveFrom)
        )
          unavailable('ALUMNI_POLICY_WINDOW_STALE');
        const row = await tx.alumni_quiet_hours_policies.create({
          data: {
            ...scope,
            timezone: values.timezone,
            start_minute: values.startMinute,
            end_minute: values.endMinute,
            approved_by_user_id: actor.userId,
            effective_from: new Date(values.effectiveFrom),
          },
        });
        return row.id;
      },
    );
  }

  /** Durable worker calls this at dispatch, never merely when enqueueing. */
  async current(actor: PolicyActor, now = new Date()) {
    const receipt =
      await this.deps.prisma.alumni_governed_policy_receipts.findFirst({
        where: {
          ...scopeOf(actor),
          stream: 'quiet',
          operation: 'QUIET_PUBLISH',
          payload: { path: ['effectiveFrom'], lte: now.toISOString() },
        },
        orderBy: { version_no: 'desc' },
      });
    if (!receipt)
      unavailable(
        'ALUMNI_QUIET_HOURS_NOT_PUBLISHED',
        'Not available until the institution publishes its quiet-hours policy',
      );
    const values = quietValues(receipt.payload);
    if (values.effectiveUntil && now >= new Date(values.effectiveUntil))
      unavailable('ALUMNI_QUIET_HOURS_EXPIRED');
    return {
      policyId: receipt.target_id,
      version: receipt.version_no,
      receiptId: receipt.id,
      ...values,
    };
  }
}
