import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { unexpiredSignalWhere } from './ops-signal-retention.helper';
import { signalState } from './ops-signal-state.helper';

/** Signals per journey read in one request (bounded read). */
export const SIGNALS_PER_JOURNEY_LIMIT = 50;
/** Aggregation window for outcome and drop counts. */
export const SIGNAL_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Redacted per-journey signal read (FR-004): request, acceptance and outcome
 * counts stay separate outcome values; state age and drop counters are shown;
 * no payload, label value outside the approved set or identifier is returned.
 */
export async function readJourneySignals(
  prisma: PrismaService,
  journey: string,
  now: Date,
) {
  const inventories = await prisma.signal_inventories.findMany({
    where: { inventory_type: 'OPERATIONS', journey, status: 'APPROVED' },
    select: {
      signal_name: true,
      unit: true,
      missing_signal_after_seconds: true,
      alert_owner: true,
      runbook_ref: true,
    },
    orderBy: { signal_name: 'asc' },
    take: SIGNALS_PER_JOURNEY_LIMIT,
  });
  if (inventories.length === 0) {
    throw new DomainException(
      ErrorCode.OPS_SIGNAL_JOURNEY_NOT_FOUND,
      'No approved operational signal exists for this journey.',
    );
  }
  const since = new Date(now.getTime() - SIGNAL_WINDOW_MS);
  const signals = await Promise.all(
    inventories.map(async (inv) => {
      const last = await prisma.operational_signal_events.findFirst({
        where: {
          journey,
          signal_name: inv.signal_name,
          ...unexpiredSignalWhere(now),
        },
        select: { observed_at: true },
        orderBy: { observed_at: 'desc' },
      });
      const outcomes = await prisma.operational_signal_events.groupBy({
        by: ['outcome'],
        where: {
          journey,
          signal_name: inv.signal_name,
          observed_at: { gte: since },
          ...unexpiredSignalWhere(now),
        },
        _count: { _all: true },
        orderBy: { outcome: 'asc' },
        take: 10,
      });
      return {
        signal_name: inv.signal_name,
        unit: inv.unit,
        alert_owner: inv.alert_owner,
        runbook_ref: inv.runbook_ref,
        ...signalState(
          last?.observed_at ?? null,
          inv.missing_signal_after_seconds,
          now,
        ),
        outcomes: outcomes.map((o) => ({
          outcome: o.outcome,
          count: o._count._all,
        })),
      };
    }),
  );
  const drops = await prisma.operational_signal_drops.groupBy({
    by: ['reason'],
    where: { journey, dropped_at: { gte: since } },
    _count: { _all: true },
    orderBy: { reason: 'asc' },
    take: 20,
  });
  return {
    journey,
    window_seconds: SIGNAL_WINDOW_MS / 1000,
    signals,
    drops: drops.map((d) => ({ reason: d.reason, count: d._count._all })),
  };
}
