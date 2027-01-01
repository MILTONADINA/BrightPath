import type { BillingPeriodStore } from './billing-period.store';
import type { StandingProjection } from './billing-period.types';

/**
 * P8-66 (PROVISIONAL): standing is derived. Full while the trial runs, then
 * full while a period with recorded payment covers today, otherwise read-only.
 * No deletion/archive path exists here. Read-only keeps the export right.
 */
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
  const due = periods.filter(
    (p) =>
      linked.has(p.id) &&
      !paid.has(p.id) &&
      new Date(p.snapshot.startsAt) <= now,
  );
  for (const period of due) {
    await store.event(period.id, 'reminder_due', {
      channel: 'in_app',
      email: 'disabled',
      dueAt: period.snapshot.startsAt,
    });
  }
  const trialEndsAt = periods[0]
    ? periods[0].snapshot.scope.trialEndsAt
    : store.scope.trialEndsAt;
  // Coverage runs on through each recorded payment that continues it.
  let deadline =
    trialEndsAt && now < new Date(trialEndsAt) ? new Date(trialEndsAt) : now;
  for (const { id, snapshot } of periods) {
    if (
      paid.has(id) &&
      new Date(snapshot.startsAt) <= deadline &&
      deadline < new Date(snapshot.endsAt)
    )
      deadline = new Date(snapshot.endsAt);
  }
  const standing = now < deadline ? 'full' : 'read_only';
  const first = due[0];
  if (first && standing === 'read_only') {
    await store.event(first.id, 'read_only', {
      effectiveAt: now.toISOString(),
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
