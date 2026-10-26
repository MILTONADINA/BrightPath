/** Reservation expiry helpers split from library-reservation-cancel.helper.ts. */
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { type LibraryTargetKind } from '../common/graph-library-policy-helper';
import {
  appendLibraryAudit,
  LIBRARY_SYSTEM_ACTOR_ID,
  logLibraryOutcome,
  type LibraryCtx,
  type LibraryTx,
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
} from './library.helper';
import {
  SEAT_BATCH,
  derivedIntentId,
  releaseReservation,
  reservationOrganizationId,
} from './library-reservation-core.helper';

/**
 * Release holds on one target whose time has passed, so they cannot block a claim
 * (FR-019: expiry releases capacity). Called by every path that needs the target
 * free - a new claim and a loan - so a lapsed hold never waits for the sweep.
 */
export function releaseExpiredFor(
  tx: LibraryTx,
  ctx: LibraryCtx,
  target: { kind: LibraryTargetKind; id: string },
  now: Date,
): Promise<void> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const stale = await tx.library_reservations.findMany({
      where: {
        tenant_id: ctx.actor.tenantId,
        organization_id: ctx.organizationId,
        target_kind: target.kind,
        target_id: target.id,
        status: 'active',
        expiry_date: { lte: now },
      },
      orderBy: { expiry_date: 'asc' },
      take: SEAT_BATCH,
    });
    const system = {
      ...ctx,
      actor: { ...ctx.actor, userId: LIBRARY_SYSTEM_ACTOR_ID },
    };
    for (const reservation of stale) {
      const released = await releaseReservation(
        tx,
        system,
        reservation,
        'expired',
        derivedIntentId(reservation.id, 'expire'),
      );
      if (released) {
        await appendLibraryAudit(
          tx,
          system,
          'library.reservation.expired',
          'library_reservation',
          reservation.id,
        );
      }
    }
  });
}

/**
 * The expiry sweep is the one library operation that reads across tenants, by
 * design: a hold lapses whether or not anyone is looking, and releasing it is a
 * system act, not a person's. It is therefore a CLOSED catalogue entry rather than
 * an unscoped query (PREFLIGHT Gate 3; README cross-spec convention 9, where the
 * class vocabulary PLATFORM_CATALOGUE | PROVISIONING | CONTROL_PLANE is proposed by
 * feature 14 and every use is labelled proposed until it is approved).
 */
export const LIBRARY_EXPIRY_SWEEP = {
  catalogueClass: 'CONTROL_PLANE',
  operation: 'library.reservation.expire',
  /** Authority: the Vercel cron bearer (CronSecretGuard). No principal, no body. */
  authority: 'CRON_SECRET',
  /**
   * Scope is server-derived: the cross-tenant step reads tenant ids only, and every
   * later read and write names its tenant and the reservation's own school.
   */
  scope: 'derived tenant ids, then explicit tenant + school predicates',
  maxTenantsPerRun: 20,
  maxHoldsPerTenant: SEAT_BATCH,
  timeBudgetMs: 45_000,
} as const;

/** Release up to `limit` lapsed holds of ONE tenant, each in its own transaction. */
async function expireTenantReservations(
  prisma: PrismaService,
  tenantId: string,
  now: Date,
  limit: number,
): Promise<number> {
  const due = await prisma.library_reservations.findMany({
    where: {
      tenant_id: tenantId,
      // A legacy hold with no school cannot be released under a school
      // predicate; it must not abort the whole tenant's sweep every run.
      organization_id: { not: null },
      target_kind: { not: null },
      status: 'active',
      expiry_date: { lte: now },
    },
    orderBy: { expiry_date: 'asc' },
    take: limit,
  });
  let released = 0;
  for (const reservation of due) {
    const ctx = {
      actor: { tenantId, userId: LIBRARY_SYSTEM_ACTOR_ID },
      organizationId: reservationOrganizationId(reservation),
      intentId: derivedIntentId(reservation.id, 'expire'),
    };
    const done = await prisma.$transaction(async (tx) => {
      const ok = await releaseReservation(tx, ctx, reservation, 'expired');
      if (ok) {
        await appendLibraryAudit(
          tx,
          ctx,
          'library.reservation.expired',
          'library_reservation',
          reservation.id,
        );
      }
      return ok;
    });
    if (done) {
      released += 1;
      logLibraryOutcome(
        LIBRARY_EXPIRY_SWEEP.operation,
        'ok',
        ctx.actor,
        ctx.organizationId,
      );
    }
  }
  return released;
}

/**
 * Bounded, idempotent expiry sweep for a scheduler (internal cron route
 * `GET /internal/cron/library-reservation-expiry`). It discovers which tenants
 * have a lapsed hold (oldest first, bounded), then processes ONE tenant at a time
 * in bounded batches, stopping at the time budget; the remainder is picked up by
 * the next run. Each reservation is released in its own transaction by its status
 * compare-and-set, so running it twice, or two runs at once, releases capacity
 * once. Returns the number of holds this run released.
 */
export function expireLibraryReservations(
  prisma: PrismaService,
  now: Date = new Date(),
  limit: number = LIBRARY_EXPIRY_SWEEP.maxHoldsPerTenant,
): Promise<number> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const perTenant = Math.min(Math.max(limit, 1), 100);
    const started = Date.now();
    // The only cross-tenant read: tenant ids with a lapsed hold, nothing else.
    const tenants = await prisma.library_reservations.groupBy({
      by: ['tenant_id'],
      where: {
        organization_id: { not: null },
        target_kind: { not: null },
        status: 'active',
        expiry_date: { lte: now },
      },
      orderBy: { _min: { expiry_date: 'asc' } },
      take: LIBRARY_EXPIRY_SWEEP.maxTenantsPerRun,
    });
    let released = 0;
    const failures: unknown[] = [];
    for (const { tenant_id: tenantId } of tenants) {
      if (Date.now() - started > LIBRARY_EXPIRY_SWEEP.timeBudgetMs) break;
      // One tenant's failure must not starve the tenants after it: finish the
      // pass, then surface the failure so the scheduler still sees it.
      try {
        released += await expireTenantReservations(
          prisma,
          tenantId,
          now,
          perTenant,
        );
      } catch (error) {
        failures.push(error);
        logLibraryOutcome(
          LIBRARY_EXPIRY_SWEEP.operation,
          'tenant_failed',
          { tenantId },
          'sweep',
        );
      }
    }
    if (failures.length > 0) throw failures[0];
    return released;
  });
}
