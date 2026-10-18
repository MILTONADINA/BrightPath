import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { pgSqlState } from '../common/pg-error.util';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { UserRole } from '../auth/roles.decorator';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
} from '../common/organization-scope.helper';
import {
  deriveCustodyState,
  evaluateAssignmentEnd,
  projectAssignmentView,
} from '../common/graph-transport-policy-helper';
import { custodyEventKind } from './transport-custody-kind.helper';
import {
  CONTENDED_SERIALIZABLE_ATTEMPTS,
  runSerializableTransportTransaction,
} from './transport-assignment-idempotency.helper';
import { resolveTransportOrganizationScope } from './transport-read-organization-scope.helper';
import {
  auditTransport,
  loadTripAndVehicle,
  schoolScope,
  scopeCovers,
  withDenialAudit,
} from './transport-access.helper';
import {
  AssignLearnerInput,
  assignmentChanged,
  decideAssignment,
} from './transport-assignment-decision.helper';
import {
  Db,
  TRANSPORT_OFFICER_ROLES,
  TRANSPORT_SCHEMA,
  intentConflict,
  isUniqueViolation,
  orConflict,
  refusalException,
} from './transport-core.helper';
import {
  assertAssignmentIntent,
  readAssignmentIntent,
  recordAssignmentIntent,
} from './transport-assignment-receipt.helper';
import { CUSTODY_EVENTS_PER_LEARNER } from './transport-custody-events.helper';

/**
 * FR-003/FR-004: eligibility, current custody and consent, vehicle records,
 * capacity and school scope are decided in ONE serializable transaction with
 * bounded retry, so competing assignments never exceed the vehicle capacity.
 * A guardian reaches this only through verified custody + consent, and the
 * authorization is decided BEFORE a replay is answered; the response names the
 * one assignment and nothing about any other learner. A seat an officer ended
 * can be assigned again (the row is reused under the new intent).
 */
export async function assignLearnerToTrip(
  prisma: PrismaService,
  input: AssignLearnerInput,
  actorUserId: string,
) {
  const ctx = { tenantId: input.tenantId, userId: actorUserId };
  const rows = await resolveActorRoleRows(prisma, ctx.tenantId, ctx.userId);
  if (
    roleRowsAuthorizingCapabilities(rows, TRANSPORT_OFFICER_ROLES).length ===
      0 &&
    roleRowsAuthorizingCapabilities(rows, [UserRole.PARENT]).length === 0
  ) {
    throw refusalException('actor_not_authorized');
  }
  const run = () =>
    requireAppliedSchema(...TRANSPORT_SCHEMA, () =>
      runSerializableTransportTransaction(
        prisma,
        async (tx) => {
          const { verdict, existing, scope, student, priorIntent } =
            await decideAssignment(tx, ctx, rows, input);
          if (verdict.outcome === 'refused')
            throw refusalException(verdict.reason);
          if (verdict.outcome === 'already_assigned') {
            const first = orConflict(existing);
            assertAssignmentIntent(priorIntent, first.id, input.consentRef);
            // Even a second request that changes no seat needs a durable
            // receipt: retrying it after an end must never re-seat the learner.
            if (!priorIntent) {
              await recordAssignmentIntent(
                tx,
                ctx.tenantId,
                scope.organization_id,
                first.id,
                input,
              );
            }
            return { assignment: projectAssignmentView(first), replayed: true };
          }
          if (priorIntent) throw intentConflict();
          let row: {
            id: string;
            trip_id: string;
            student_id: string;
            status: string;
          };
          if (existing) {
            const reassigned = await tx.transport_trip_assignments.updateMany({
              where: { id: existing.id, ...scope, status: { not: 'assigned' } },
              data: {
                consent_ref: input.consentRef,
                status: 'assigned',
                ended_at: null,
                updated_at: new Date(),
              },
            });
            if (reassigned.count !== 1) throw assignmentChanged();
            row = { ...existing, status: 'assigned' };
          } else {
            row = await tx.transport_trip_assignments.create({
              data: {
                ...scope,
                student_id: student.id,
                consent_ref: input.consentRef,
                intent_id: input.intentId,
                created_by: ctx.userId,
              },
            });
          }
          // The assignment keeps the intent it was created under; whichever
          // intent seated it now is recorded so any of them replays correctly.
          await recordAssignmentIntent(
            tx,
            ctx.tenantId,
            scope.organization_id,
            row.id,
            input,
          );
          await auditTransport(
            tx,
            ctx,
            existing
              ? 'transport.assignment.reassigned'
              : 'transport.assignment.created',
            { type: 'transport_trip_assignment', id: row.id },
            { trip_id: scope.trip_id, student_id: student.id },
          );
          return { assignment: projectAssignmentView(row), replayed: false };
        },
        CONTENDED_SERIALIZABLE_ATTEMPTS,
      ),
    );
  try {
    return await withDenialAudit(prisma, ctx, 'assignment', run);
  } catch (error) {
    if (!isUniqueViolation(error) && pgSqlState(error) !== '23505') throw error;
    // A concurrent writer with the same learner/intent won: return its row. A
    // collision on the intent alone (another learner) has no such row - that is
    // a request id reused for a different request.
    // The winner is read inside the trip's school, derived as the decision does.
    const [winner, claimed] = await requireAppliedSchema(
      ...TRANSPORT_SCHEMA,
      async () => {
        const { vehicle } = await loadTripAndVehicle(
          prisma,
          ctx.tenantId,
          input.tripId,
        );
        return Promise.all([
          prisma.transport_trip_assignments.findFirst({
            where: {
              tenant_id: ctx.tenantId,
              organization_id: vehicle.organization_id,
              trip_id: input.tripId,
              student_id: input.studentId,
            },
          }),
          readAssignmentIntent(
            prisma,
            ctx.tenantId,
            vehicle.organization_id,
            input.intentId,
          ),
        ]);
      },
    );
    const seat = orConflict(winner);
    assertAssignmentIntent(claimed, seat.id, input.consentRef);
    // A different intent can lose the learner's unique-seat race. Re-enter
    // the serializable decision so that intent is retained before answering.
    if (!claimed) return run();
    return { assignment: projectAssignmentView(seat), replayed: true };
  }
}

/** The locked seat row (raw: Prisma has no row lock) the end operation works from. */
export interface LockedSeat {
  id: string;
  organization_id: string;
  trip_id: string;
  student_id: string;
  status: string;
}

/**
 * An officer ends a learner's seat on a trip. The seat is locked first - the
 * very row lock the custody trigger takes - so a boarding cannot commit
 * between the custody read and the end, and the end is refused while the
 * learner is on board (custody must first be handed over or resolved). Ending
 * a seat that is already ended returns it unchanged. A foreign seat is a 404.
 */
export function endTripAssignment(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  assignmentId: string,
) {
  const ctx = { tenantId, userId: actorUserId };
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const scope = await resolveTransportOrganizationScope(
      prisma,
      tenantId,
      actorUserId,
      TRANSPORT_OFFICER_ROLES,
    );
    return withDenialAudit(prisma, ctx, 'assignment', () =>
      prisma.$transaction(async (tx) => {
        // The school predicate is part of the lock, so a seat outside the
        // actor's schools is never row-locked (and never contended) at all.
        const schools = scope.tenantWide
          ? Prisma.empty
          : Prisma.sql`AND organization_id = ANY(${scope.organizationIds}::uuid[])`;
        const [seat] = await tx.$queryRaw<LockedSeat[]>(
          Prisma.sql`SELECT id, organization_id, trip_id, student_id, status FROM public.transport_trip_assignments WHERE id = ${assignmentId}::uuid AND tenant_id = ${tenantId}::uuid ${schools} FOR UPDATE`,
        );
        if (!seat || !scopeCovers(scope, seat.organization_id)) {
          throw new NotFoundException('Assignment not found');
        }
        const events = await tx.transport_custody_events.findMany({
          where: {
            ...schoolScope(tenantId, seat.organization_id),
            trip_id: seat.trip_id,
            student_id: seat.student_id,
          },
          select: { kind: true },
          take: CUSTODY_EVENTS_PER_LEARNER,
        });
        const verdict = evaluateAssignmentEnd({
          status: seat.status,
          state: deriveCustodyState({
            assigned: true,
            events: events.map((event) => ({
              kind: custodyEventKind(event.kind),
            })),
          }),
        });
        if (verdict.outcome === 'refused') {
          throw refusalException(verdict.reason);
        }
        const ended = verdict.outcome === 'end';
        if (ended) {
          const now = new Date();
          await tx.transport_trip_assignments.updateMany({
            where: {
              id: seat.id,
              ...schoolScope(tenantId, seat.organization_id),
              status: 'assigned',
            },
            data: { status: 'ended', ended_at: now, updated_at: now },
          });
          await auditTransport(
            tx,
            ctx,
            'transport.assignment.ended',
            { type: 'transport_trip_assignment', id: seat.id },
            { trip_id: seat.trip_id, student_id: seat.student_id },
          );
        }
        return {
          assignment: projectAssignmentView({
            ...seat,
            status: ended ? 'ended' : seat.status,
          }),
          ended,
        };
      }),
    );
  });
}

/**
 * The withdrawal cascade (CLAUDE.md: soft-delete releases ACTIVE memberships,
 * history is retained): the seats a leaving learner holds on trips end with
 * the other memberships, in the caller's transaction. A deployment that does
 * not carry the transport tables yet has no seats to end - and a missing-table
 * error inside the caller's transaction would abort it - so the table's
 * existence is probed first rather than caught afterwards.
 */
export async function endLearnerTripAssignments(
  tx: Db,
  tenantId: string,
  studentId: string,
  now: Date,
): Promise<number> {
  const [probe] = await tx.$queryRaw<Array<{ present: boolean }>>(
    Prisma.sql`SELECT to_regclass('public.transport_trip_assignments') IS NOT NULL AS present`,
  );
  if (!probe?.present) return 0;
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const ended = await tx.transport_trip_assignments.updateMany({
      where: { tenant_id: tenantId, student_id: studentId, status: 'assigned' },
      data: { status: 'ended', ended_at: now, updated_at: now },
    });
    if (ended.count > 0) {
      // A system cascade (no officer acts), audited like an officer's end so
      // released seats are never a silent change to a custody roster.
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: null,
          action: 'transport.assignment.ended',
          resource_type: 'transport_trip_assignment',
          resource_id: null,
          changes: {
            student_id: studentId,
            seats_ended: ended.count,
            cause: 'learner_withdrawn',
          },
          status: 'success',
        },
      });
    }
    return ended.count;
  });
}
