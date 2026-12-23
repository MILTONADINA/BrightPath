import type { BillingPeriodStore } from './billing-period.store';
import type { StandingProjection } from './billing-period.types';

const GRACE_MS = 14 * 86400000;
const after = (instant: string, ms: number) =>
  new Date(new Date(instant).getTime() + ms);

/** No deletion/archive path exists here. An unpaid period retains export rights. */
export async function projectStanding(
  store: BillingPeriodStore,
  now: Date,
): Promise<StandingProjection> {
  const periods = await store.periods();
  const events = await store.events();
  const paid = new Set(
    events.filter((e) => e.kind === 'paid').map((e) => e.period_id),
  );
  // Only a period the school could be asked to pay: its renewal was linked.
  const linked = new Set(
    events.filter((e) => e.kind === 'renewal_linked').map((e) => e.period_id),
  );
  const billed = periods.filter((p) => linked.has(p.id) || paid.has(p.id));
  const due = billed.filter(
    (p) => new Date(p.snapshot.startsAt) <= now && !paid.has(p.id),
  );
  // Until the period that follows a trial is paid, access ends with the trial:
  // no grace, and a prepared but unpaid period confers nothing.
  const opening = periods[0];
  const trialEndsAt = opening
    ? opening.snapshot.scope.trialEndsAt
    : store.scope.trialEndsAt;
  // PBR-5: the period whose payment ended a lapse; older debts stop nothing.
  const recovered = periods.findLast((p) =>
    events.some(
      (e) =>
        e.period_id === p.id && e.kind === 'paid' && e.payload.endsTrialLapse,
    ),
  );
  const unconverted =
    !!trialEndsAt && !(opening && paid.has(opening.id)) && !recovered;
  const blocking = recovered
    ? due.filter((p) => p.snapshot.startsAt > recovered.snapshot.startsAt)
    : due;
  for (const period of due) {
    await store.event(period.id, 'reminder_due', {
      channel: 'in_app',
      email: 'disabled',
      dueAt: period.snapshot.startsAt,
    });
  }
  const first = blocking[0];
  // A renewal that could not be issued yet is a missed renewal too: the same 14
  // days run from the last billed end. A cancellation ends with that period.
  const facts = await store.renewalFacts();
  const ending =
    facts.cancel_at_period_end === true || facts.status === 'cancelled';
  const anchor =
    billed.at(-1)?.snapshot.endsAt ?? periods[0]?.snapshot.startsAt;
  const deadline = unconverted
    ? new Date(trialEndsAt)
    : first
      ? after(first.snapshot.startsAt, GRACE_MS)
      : anchor
        ? after(anchor, ending ? 0 : GRACE_MS)
        : now;
  const standing = now < deadline ? 'full' : 'read_only';
  if (first && standing === 'read_only') {
    await store.event(first.id, 'read_only', {
      effectiveAt: deadline.toISOString(),
      exportAllowed: true,
    });
  }
  // A fresh revision on each refresh fences concurrent/delayed standing deliveries.
  const revision = await store.sql.query<{ revision: number }>(
    `INSERT INTO public.platform_billing_standing_revisions (tenant_id, school_id)
     VALUES ($1,$2) ON CONFLICT (tenant_id, school_id) DO UPDATE
     SET revision=platform_billing_standing_revisions.revision+1 RETURNING revision`,
    [store.scope.tenantId, store.scope.schoolId],
  );
  return {
    tenantId: store.scope.tenantId,
    schoolId: store.scope.schoolId,
    revision: revision.rows[0].revision,
    standing,
    exportAllowed: true,
    validUntil:
      standing === 'full' ? deadline.toISOString() : now.toISOString(),
    source: 'platform_billing',
  };
}
