import { NotFoundException, PayloadTooLargeException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import {
  TRANSPORT_COPY,
  deriveCustodyState,
  evaluateHandoverResolution,
  formatRecordedProgress,
} from '../common/graph-transport-policy-helper';
import { custodyEventKind } from './transport-custody-kind.helper';
import {
  TripAccess,
  auditTransport,
  resolveActorTenant,
  resolveTripAccess,
  schoolScope,
} from './transport-access.helper';
import {
  CustodyRow,
  TRANSPORT_SCHEMA,
  TransportContext,
  orConflict,
  refusalException,
} from './transport-core.helper';
import {
  recordAlighting,
  recordBoarding,
} from './transport-custody-boarding.helper';
import {
  AlightingInput,
  BoardingInput,
  HandoverResolutionInput,
  LostRace,
  appendCustodyEvent,
  eventView,
  findEventReplay,
  loadLearnerState,
  runTransportOperation,
  settleLostRace,
} from './transport-custody-events.helper';

export function resolveOnce(
  prisma: PrismaService,
  ctx: TransportContext,
  access: TripAccess,
  eventId: string,
  dto: HandoverResolutionInput,
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const base = {
      ...schoolScope(ctx.tenantId, access.organizationId),
      trip_id: access.trip.id,
    };
    const uncertain = await prisma.transport_custody_events.findFirst({
      where: { ...base, id: eventId, kind: 'uncertain' },
    });
    if (!uncertain) throw new NotFoundException('Handover event not found');
    const replay = await findEventReplay(
      prisma,
      ctx,
      access,
      dto.resolution_id,
      uncertain.student_id,
      ['uncertain_resolved'],
      {
        recipient_ref: dto.recipient_ref ?? null,
        verification_ref: dto.verification_ref ?? null,
        reason: dto.reason ?? null,
      },
    );
    if (replay) return resolutionView(replay, true);
    const resolved = await prisma.transport_custody_events.findFirst({
      where: {
        ...base,
        resolves_event_id: eventId,
        kind: 'uncertain_resolved',
      },
    });
    const custody = await loadLearnerState(
      prisma,
      ctx,
      access,
      uncertain.student_id,
    );
    const verdict = evaluateHandoverResolution({
      state: custody.state,
      actorUserId: ctx.userId,
      recordedBy: uncertain.recorded_by,
      actorIsOfficer: access.kind === 'officer',
      reason: dto.reason ?? null,
      verificationRef: dto.verification_ref ?? null,
      alreadyResolved: resolved !== null,
    });
    if (verdict.outcome === 'refused') throw refusalException(verdict.reason);
    if (verdict.outcome === 'duplicate') {
      return resolutionView(orConflict(resolved), true);
    }
    const row = await appendCustodyEvent(prisma, ctx, access, {
      id: dto.resolution_id,
      studentId: uncertain.student_id,
      kind: 'uncertain_resolved',
      capturedAt: new Date().toISOString(),
      recipientRef: dto.recipient_ref,
      verificationRef: dto.verification_ref,
      resolvesEventId: eventId,
      reason: dto.reason,
    });
    return row instanceof LostRace ? row : resolutionView(row, false);
  });
}

/**
 * FR-002 / O-38-6: an uncertain handover is cleared only by a named officer
 * other than its recorder, by APPENDING a resolution event with a reason and
 * the verification reference. The uncertain event is never edited or deleted.
 */
export function resolveHandover(
  prisma: PrismaService,
  userId: string,
  tripId: string,
  eventId: string,
  dto: HandoverResolutionInput,
) {
  return runTransportOperation(prisma, userId, 'alight', async (ctx) => {
    const access = await resolveTripAccess(prisma, ctx, tripId);
    return settleLostRace(() => resolveOnce(prisma, ctx, access, eventId, dto));
  });
}

export const resolutionView = (row: CustodyRow, duplicate: boolean) => ({
  event: eventView(row),
  state: 'alighted' as const,
  duplicate,
});

export type ManifestStudent = Prisma.studentsGetPayload<{
  select: typeof STUDENT_IDENTITY_SELECT;
}>;

/** Pure: the learners with their derived custody state, and the per-state counts. */
export function summariseManifest(
  students: readonly ManifestStudent[],
  events: ReadonlyArray<{ student_id: string; kind: string }>,
) {
  const learners = students.map((student) => ({
    studentId: student.id,
    name:
      student.profiles?.full_name ??
      `${student.first_name} ${student.last_name}`,
    admissionNumber: student.admission_number,
    state: deriveCustodyState({
      assigned: true,
      events: events
        .filter((event) => event.student_id === student.id)
        .map((event) => ({ kind: custodyEventKind(event.kind) })),
    }),
  }));
  const count = (state: string) =>
    learners.filter((learner) => learner.state === state).length;
  return {
    learners,
    counts: {
      total: learners.length,
      assigned: count('assigned'),
      boarded: count('boarded'),
      alighted: count('alighted'),
      uncertain: count('uncertain'),
    },
  };
}

/** A trip manifest is complete or rejected; a silent prefix would make every count a lie. */
export const MANIFEST_LIMIT = 200;
export const MANIFEST_EVENT_LIMIT = 1000;
export const manifestTooLarge = () =>
  new PayloadTooLargeException('This trip manifest is too large to serve');

/** US-38.4/5: the operator's minimum manifest; counts, never "all aboard". */
export async function getManifest(
  prisma: PrismaService,
  userId: string,
  tripId: string,
) {
  const ctx = { tenantId: await resolveActorTenant(prisma, userId), userId };
  const access = await resolveTripAccess(prisma, ctx, tripId);
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const base = schoolScope(ctx.tenantId, access.organizationId);
    // One snapshot keeps a concurrent withdrawal/handover from mixing old
    // membership with new custody. Open custody survives ended memberships and
    // soft deletion; it disappears only after a recorded handover/resolution.
    const { students, events } = await prisma.$transaction(
      async (tx) => {
        const events = await tx.transport_custody_events.findMany({
          where: { ...base, trip_id: access.trip.id },
          select: { student_id: true, kind: true },
          take: MANIFEST_EVENT_LIMIT + 1,
        });
        if (events.length >= MANIFEST_EVENT_LIMIT + 1) throw manifestTooLarge();
        const openCustody = [
          ...new Set(events.map((event) => event.student_id)),
        ].filter((studentId) => {
          const state = deriveCustodyState({
            assigned: true,
            events: events
              .filter((event) => event.student_id === studentId)
              .map((event) => ({ kind: custodyEventKind(event.kind) })),
          });
          return state === 'boarded' || state === 'uncertain';
        });
        const assigned = await tx.transport_trip_assignments.findMany({
          where: {
            ...base,
            trip_id: access.trip.id,
            OR: [{ status: 'assigned' }, { student_id: { in: openCustody } }],
          },
          select: { student_id: true },
          orderBy: { created_at: 'asc' },
          take: MANIFEST_LIMIT + 1,
        });
        if (assigned.length >= MANIFEST_LIMIT + 1) throw manifestTooLarge();
        const students = await tx.students.findMany({
          where: {
            id: { in: assigned.map((row) => row.student_id) },
            ...base,
            OR: [{ deleted_at: null }, { id: { in: openCustody } }],
          },
          select: STUDENT_IDENTITY_SELECT,
          take: MANIFEST_LIMIT + 1,
        });
        if (students.length >= MANIFEST_LIMIT + 1) throw manifestTooLarge();
        return { students, events };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const { learners, counts } = summariseManifest(students, events);
    await auditTransport(
      prisma,
      ctx,
      'transport.manifest.read',
      { type: 'transport_trip', id: access.trip.id },
      { learners: counts.total },
    );
    return {
      tripId: access.trip.id,
      tripDate: access.trip.trip_date,
      learners,
      counts,
      progressText: formatRecordedProgress(
        counts.total - counts.assigned,
        counts.total,
      ),
      physicalHeadcountRequired: true as const,
      headcountPrompt: TRANSPORT_COPY.headcountPrompt,
      overCapacity: counts.total > access.vehicle.capacity,
    };
  });
}

/** The trips service inherits the custody operations to stay under its line cap. */
export abstract class TransportCustodyOperations {
  protected constructor(protected readonly prisma: PrismaService) {}

  recordBoarding(userId: string, tripId: string, dto: BoardingInput) {
    return recordBoarding(this.prisma, userId, tripId, dto);
  }

  recordAlighting(userId: string, tripId: string, dto: AlightingInput) {
    return recordAlighting(this.prisma, userId, tripId, dto);
  }

  resolveHandover(
    userId: string,
    tripId: string,
    eventId: string,
    dto: HandoverResolutionInput,
  ) {
    return resolveHandover(this.prisma, userId, tripId, eventId, dto);
  }

  getManifest(userId: string, tripId: string) {
    return getManifest(this.prisma, userId, tripId);
  }
}
