import { ErrorCode } from '../../common/errors/error-codes';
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
  listReceipts,
  type PolicyPage,
  requireIndependentApprover,
  scopeOf,
  unavailable,
} from './governed-policy-helper';
import { assertPublishWindow } from './policy-window-helper';
import {
  publishedView,
  quietValues,
  validateQuiet,
} from './quiet-policy-helper';
import { receiptValues } from './governed-policy-stored';

/** School supplies every value. No published policy means explicitly unavailable. */
export class AlumniQuietHoursService {
  constructor(private readonly deps: PolicyDeps) {}

  async propose(actor: PolicyActor, input: PolicyEvidence & QuietValues) {
    await admitted(this.deps, actor, 'alumni.quiet_hours.propose');
    if (!(await this.deps.ports.canPreparePolicy(actor, 'alumni.quiet_hours')))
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
    if (!draft) return deny(this.deps, actor, ErrorCode.RESOURCE_NOT_FOUND);
    await requireIndependentApprover(
      this.deps,
      actor,
      draft,
      'alumni.quiet_hours',
    );
    const values = validateQuiet(quietValues(receiptValues(draft)));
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
        assertPublishWindow(values, previous, now);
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
      'alumni.quiet_hours',
    );
  }

  /** Drafts and publications, for preparers and school-named approvers. */
  async list(actor: PolicyActor, page: PolicyPage) {
    await admitted(this.deps, actor, 'alumni.quiet_hours.read');
    return listReceipts(
      this.deps,
      actor,
      'alumni.quiet_hours',
      ['QUIET_PROPOSE', 'QUIET_PUBLISH'],
      page,
    );
  }

  /** Durable worker calls this at dispatch, never merely when enqueueing. */
  async current(actor: PolicyActor, now = new Date()) {
    await admitted(this.deps, actor, 'alumni.quiet_hours.read');
    const receipt =
      await this.deps.prisma.alumni_governed_policy_receipts.findFirst({
        where: {
          ...scopeOf(actor),
          stream: 'quiet',
          operation: 'QUIET_PUBLISH',
          effective_from: { lte: now },
        },
        orderBy: { version_no: 'desc' },
      });
    if (!receipt)
      unavailable(
        'ALUMNI_QUIET_HOURS_NOT_PUBLISHED',
        'Not available until the institution publishes its quiet-hours policy',
      );
    const view = publishedView(receipt);
    if (view.effectiveUntil && now >= new Date(view.effectiveUntil))
      unavailable('ALUMNI_QUIET_HOURS_EXPIRED');
    return view;
  }

  /** Work already evaluated re-reads the version it started on, even if superseded. */
  async bound(actor: PolicyActor, receiptId: string) {
    await admitted(this.deps, actor, 'alumni.quiet_hours.read');
    const receipt =
      await this.deps.prisma.alumni_governed_policy_receipts.findFirst({
        where: {
          ...scopeOf(actor),
          id: receiptId,
          operation: 'QUIET_PUBLISH',
        },
      });
    if (!receipt) return deny(this.deps, actor, ErrorCode.RESOURCE_NOT_FOUND);
    return publishedView(receipt);
  }
}
