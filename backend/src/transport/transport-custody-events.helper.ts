import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  type CustodyEventKind,
  type CustodyState,
  deriveCustodyState,
} from '../common/graph-transport-policy-helper';
import {
  type ReplayPayload,
  replayPayloadMatches,
} from './transport-replay-payload.helper';
import {
  custodyEventKind,
  isCustodyEventKind,
} from './transport-custody-kind.helper';
import {
  TripAccess,
  auditTransport,
  recordTransportSignal,
  resolveActorTenant,
  schoolScope,
  withDenialAudit,
} from './transport-access.helper';
import {
  CustodyOperation,
  CustodyRow,
  Db,
  TRANSPORT_SCHEMA,
  TransportContext,
  foreignIntent,
  guardOutage,
  intentConflict,
  isUniqueViolation,
  orConflict,
} from './transport-core.helper';

export interface BoardingInput {
  event_id: string;
  student_id: string;
  captured_at: string;
  location_present?: boolean;
  stop_label?: string;
}
export interface AlightingInput extends BoardingInput {
  outcome: 'confirmed' | 'uncertain';
  recipient_ref?: string;
  verification_ref?: string;
  /** Accepted only to be ignored: a phone number never authorizes release. */
  recipient_phone?: string;
}
export interface HandoverResolutionInput {
  resolution_id: string;
  reason: string;
  verification_ref: string;
  recipient_ref?: string;
}

export const eventView = (row: CustodyRow) => ({
  id: row.id,
  tripId: row.trip_id,
  studentId: row.student_id,
  kind: custodyEventKind(row.kind),
  capturedAt: row.captured_at,
  ...(row.resolves_event_id && {
    resolvesEventId: row.resolves_event_id,
  }),
});

export async function runTransportOperation<T>(
  prisma: PrismaService,
  userId: string,
  operation: CustodyOperation,
  work: (ctx: TransportContext) => Promise<T>,
): Promise<T> {
  return guardOutage(operation, async () => {
    const ctx = { tenantId: await resolveActorTenant(prisma, userId), userId };
    return withDenialAudit(prisma, ctx, operation, () => work(ctx));
  });
}

/**
 * A learner has at most four events per trip - one boarded, one alighted, one
 * uncertain and one resolution - because partial unique indexes bound each
 * kind, so this read is complete by construction, never a prefix.
 */
export const CUSTODY_EVENTS_PER_LEARNER = 4;

export function loadLearnerState(
  db: Db,
  ctx: TransportContext,
  access: TripAccess,
  studentId: string,
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const base = schoolScope(ctx.tenantId, access.organizationId);
    const [assignment, events] = await Promise.all([
      db.transport_trip_assignments.findFirst({
        where: {
          ...base,
          trip_id: access.trip.id,
          student_id: studentId,
          status: 'assigned',
        },
        select: { id: true },
      }),
      db.transport_custody_events.findMany({
        where: { ...base, trip_id: access.trip.id, student_id: studentId },
        orderBy: { captured_at: 'asc' },
        take: CUSTODY_EVENTS_PER_LEARNER,
      }),
    ]);
    return {
      events,
      state: deriveCustodyState({
        assigned: assignment !== null,
        events: events.map((event) => ({
          kind: custodyEventKind(event.kind),
        })),
      }),
    };
  });
}

/** A prior event under this client id is the same intent; reuse elsewhere is a conflict. */
export function findEventReplay(
  db: Db,
  ctx: TransportContext,
  access: TripAccess,
  eventId: string,
  studentId: string,
  kinds: readonly CustodyEventKind[],
  expected: ReplayPayload = {},
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const prior = await db.transport_custody_events.findFirst({
      where: {
        ...schoolScope(ctx.tenantId, access.organizationId),
        id: eventId,
      },
    });
    if (!prior) {
      // The id is the primary key: one held by another school must not read
      // as a 409 (which would confirm it exists) - it answers 404.
      const elsewhere = await db.transport_custody_events.findFirst({
        where: { tenant_id: ctx.tenantId, id: eventId },
        select: { id: true },
      });
      if (elsewhere) throw foreignIntent();
      return null;
    }
    const same =
      prior.trip_id === access.trip.id &&
      prior.student_id === studentId &&
      isCustodyEventKind(prior.kind) &&
      kinds.includes(prior.kind) &&
      replayPayloadMatches(prior, expected);
    if (!same) throw intentConflict();
    return prior;
  });
}

export interface CustodyEventData {
  id: string;
  studentId: string;
  kind: CustodyEventKind;
  capturedAt: string;
  locationPresent?: boolean;
  stopLabel?: string;
  recipientRef?: string | null;
  verificationRef?: string | null;
  resolvesEventId?: string | null;
  reason?: string | null;
}

/**
 * An append that lost a race for this learner and trip - to a duplicate (a
 * unique index) or to a conflicting custody change (the transition trigger,
 * check violation 23514). The operation re-reads and re-decides once.
 */
export class LostRace {
  constructor(readonly error: unknown) {}
}

/**
 * The transition trigger's refusal surfaces through Prisma 7 + adapter-pg as a
 * PrismaClientKnownRequestError (P2039) whose driver cause carries the
 * PostgreSQL SQLSTATE; the code alone is not stable, the cause is.
 */
export function isTransitionRefusal(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  const cause = (
    error.meta?.driverAdapterError as
      { cause?: { originalCode?: unknown } } | undefined
  )?.cause;
  return cause?.originalCode === '23514';
}

/**
 * Run one decide-and-append pass; when its append loses a race, run it ONCE
 * more against the committed result. The second pass answers from the winner:
 * a replay or duplicate returns the recorded event, a conflicting outcome is
 * refused with its typed reason, a reused id is an intent conflict. Losing
 * twice is a real fault (never a silent success) and rethrows the cause.
 */
export async function settleLostRace<T>(
  attempt: () => Promise<T | LostRace>,
): Promise<T> {
  const first = await attempt();
  if (!(first instanceof LostRace)) return first;
  const second = await attempt();
  if (second instanceof LostRace) throw second.error;
  return second;
}

/** The open-uncertain signal: raised when a handover is reported, cleared by a human. */
export const OPEN_UNCERTAIN_SIGNAL = 'transport_uncertain_handover_open';

/** Append one custody event + its audit row; a LostRace when a concurrent writer won. */
export function appendCustodyEvent(
  prisma: PrismaService,
  ctx: TransportContext,
  access: TripAccess,
  event: CustodyEventData,
  /**
   * Runs first inside the write transaction: a decision that rests on mutable
   * authority is re-taken here, under lock, and throws to roll the append back.
   */
  recheck?: (tx: Db) => Promise<void>,
): Promise<CustodyRow | LostRace> {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const locationPresent = event.locationPresent === true;
    try {
      const row = await prisma.$transaction(async (tx) => {
        if (recheck) await recheck(tx);
        const created = await tx.transport_custody_events.create({
          data: {
            id: event.id,
            tenant_id: ctx.tenantId,
            organization_id: access.organizationId,
            trip_id: access.trip.id,
            student_id: event.studentId,
            kind: event.kind,
            recorded_by: ctx.userId,
            recipient_ref: event.recipientRef ?? null,
            verification_ref: event.verificationRef ?? null,
            resolves_event_id: event.resolvesEventId ?? null,
            reason: event.reason ?? null,
            captured_at: new Date(event.capturedAt),
            location_present: locationPresent,
            stop_label: locationPresent ? (event.stopLabel ?? null) : null,
          },
        });
        await auditTransport(
          tx,
          ctx,
          `transport.custody.${event.kind}`,
          { type: 'transport_custody_event', id: created.id },
          { trip_id: access.trip.id, student_id: event.studentId },
        );
        return created;
      });
      if (row.kind === 'uncertain') {
        recordTransportSignal(OPEN_UNCERTAIN_SIGNAL, 'raised');
      } else if (row.kind === 'uncertain_resolved') {
        recordTransportSignal(OPEN_UNCERTAIN_SIGNAL, 'cleared');
      }
      return row;
    } catch (error) {
      if (isUniqueViolation(error) || isTransitionRefusal(error)) {
        return new LostRace(error);
      }
      throw error;
    }
  });
}

/**
 * The handover record of a learner in its derived state: an unresolved
 * uncertain event while uncertain, else the release or its resolution.
 */
export const terminalEvent = (
  events: CustodyRow[],
  state: CustodyState,
): CustodyRow =>
  orConflict(
    events.find((event) =>
      state === 'uncertain'
        ? event.kind === 'uncertain'
        : event.kind === 'alighted' || event.kind === 'uncertain_resolved',
    ),
  );
