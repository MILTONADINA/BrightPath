import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  TRANSPORT_COPY,
  evaluateAlighting,
  reconcileBoardingCapture,
} from '../common/graph-transport-policy-helper';
import { storedLocation } from './transport-replay-payload.helper';
import {
  TripAccess,
  recordTransportSignal,
  resolveTripAccess,
  schoolScope,
} from './transport-access.helper';
import {
  loadAuthorities,
  loadAuthoritiesLocked,
} from './transport-authorities.helper';
import {
  CustodyRow,
  TRANSPORT_SCHEMA,
  TransportContext,
  orConflict,
  refusalException,
  releaseRecipientConflict,
} from './transport-core.helper';
import {
  AlightingInput,
  BoardingInput,
  LostRace,
  appendCustodyEvent,
  eventView,
  findEventReplay,
  loadLearnerState,
  runTransportOperation,
  settleLostRace,
  terminalEvent,
} from './transport-custody-events.helper';

export const boardingView = (row: CustodyRow, duplicate: boolean) => ({
  event: eventView(row),
  duplicate,
  physicalHeadcountRequired: true as const,
  headcountPrompt: TRANSPORT_COPY.headcountPrompt,
});

export const alightingView = (row: CustodyRow, duplicate: boolean) => ({
  event: eventView(row),
  state:
    row.kind === 'uncertain' ? ('uncertain' as const) : ('alighted' as const),
  duplicate,
  message: row.kind === 'uncertain' ? TRANSPORT_COPY.handoverUnconfirmed : null,
});

export function boardOnce(
  prisma: PrismaService,
  ctx: TransportContext,
  access: TripAccess,
  dto: BoardingInput,
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const replay = await findEventReplay(
      prisma,
      ctx,
      access,
      dto.event_id,
      dto.student_id,
      ['boarded'],
      {
        captured_at: new Date(dto.captured_at),
        ...storedLocation(dto.location_present, dto.stop_label),
      },
    );
    if (replay) return boardingView(replay, true);
    const now = new Date();
    const custody = await loadLearnerState(prisma, ctx, access, dto.student_id);
    // Pickup authority only matters for a learner who has not boarded yet.
    const authorities =
      custody.state === 'assigned'
        ? await loadAuthorities(
            prisma,
            schoolScope(ctx.tenantId, access.organizationId),
            dto.student_id,
            null,
            now,
          )
        : [];
    const verdict = reconcileBoardingCapture({
      state: custody.state,
      authorities,
      now,
    });
    if (verdict.outcome === 'refused') throw refusalException(verdict.reason);
    if (verdict.outcome === 'duplicate') {
      recordTransportSignal('transport_board_duplicate_total');
      // Deliberate semantics (FR-005/FR-006/FR-007, reconcileBoardingCapture):
      // a second scan of an already-boarded learner under a NEW event id is a
      // duplicate capture, answered with the RECORDED boarding (duplicate:true)
      // and never a second event. Unlike a handover, boarding carries no
      // recipient whose identity could contradict the record; captured_at,
      // location and stop label are telemetry of the later scan, so the
      // response shows the stored values and the client sees any difference.
      // A boarded event exists whenever the state is past `assigned`: the
      // transition trigger refuses every later event without one.
      const recorded = custody.events.find((event) => event.kind === 'boarded');
      return boardingView(orConflict(recorded), true);
    }
    const row = await appendCustodyEvent(
      prisma,
      ctx,
      access,
      {
        id: dto.event_id,
        studentId: dto.student_id,
        kind: 'boarded',
        capturedAt: dto.captured_at,
        locationPresent: dto.location_present,
        stopLabel: dto.stop_label,
      },
      async (tx) => {
        const { authorities, at } = await loadAuthoritiesLocked(
          tx,
          schoolScope(ctx.tenantId, access.organizationId),
          dto.student_id,
          null,
        );
        const locked = reconcileBoardingCapture({
          state: custody.state,
          authorities,
          now: at,
        });
        if (locked.outcome === 'refused') {
          throw refusalException(locked.reason);
        }
      },
    );
    return row instanceof LostRace ? row : boardingView(row, false);
  });
}

/** FR-005/FR-006/FR-007: boarding is its own transition against the current trip. */
export function recordBoarding(
  prisma: PrismaService,
  actor: TransportContext,
  tripId: string,
  dto: BoardingInput,
) {
  return runTransportOperation(prisma, actor, 'board', async (ctx) => {
    const access = await resolveTripAccess(prisma, ctx, tripId);
    return settleLostRace(() => boardOnce(prisma, ctx, access, dto));
  });
}

export function alightOnce(
  prisma: PrismaService,
  ctx: TransportContext,
  access: TripAccess,
  dto: AlightingInput,
) {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    const replay = await findEventReplay(
      prisma,
      ctx,
      access,
      dto.event_id,
      dto.student_id,
      // The requested outcome fixes the stored kind: replaying a confirmed
      // handover as uncertain (or the reverse) is a different request.
      [dto.outcome === 'uncertain' ? 'uncertain' : 'alighted'],
      {
        captured_at: new Date(dto.captured_at),
        recipient_ref: dto.recipient_ref ?? null,
        verification_ref: dto.verification_ref ?? null,
        ...storedLocation(dto.location_present, dto.stop_label),
      },
    );
    if (replay) return alightingView(replay, true);
    const now = new Date();
    const custody = await loadLearnerState(prisma, ctx, access, dto.student_id);
    // Only a boarded learner and a named recipient are judged against authority.
    const authorities =
      custody.state === 'boarded' && dto.recipient_ref
        ? await loadAuthorities(
            prisma,
            schoolScope(ctx.tenantId, access.organizationId),
            dto.student_id,
            dto.recipient_ref,
            now,
          )
        : [];
    const verdict = evaluateAlighting({
      state: custody.state,
      outcome: dto.outcome,
      recipient: {
        ref: dto.recipient_ref ?? null,
        verificationRef: dto.verification_ref ?? null,
        phoneNumber: dto.recipient_phone ?? null,
      },
      authorities,
      now,
    });
    if (verdict.outcome === 'refused') throw refusalException(verdict.reason);
    if (verdict.outcome === 'duplicate') {
      const recorded = terminalEvent(custody.events, custody.state);
      // A new request id is a new request: a confirmed release to someone other
      // than the recorded recipient must not be answered as if it were honoured.
      // A confirmed outcome reaches here only for an alighted learner (an open
      // uncertain handover refuses it), so the recorded event is never uncertain.
      if (
        dto.outcome !== 'uncertain' &&
        recorded.kind === 'alighted' &&
        (recorded.recipient_ref ?? null) !== (dto.recipient_ref ?? null)
      ) {
        throw releaseRecipientConflict();
      }
      return alightingView(recorded, true);
    }
    const row = await appendCustodyEvent(
      prisma,
      ctx,
      access,
      {
        id: dto.event_id,
        studentId: dto.student_id,
        kind: verdict.outcome === 'uncertain' ? 'uncertain' : 'alighted',
        capturedAt: dto.captured_at,
        locationPresent: dto.location_present,
        stopLabel: dto.stop_label,
        recipientRef: dto.recipient_ref,
        verificationRef: dto.verification_ref,
      },
      // Only a confirmed release rests on authority; re-judge it under lock.
      verdict.outcome === 'alight'
        ? async (tx) => {
            const { authorities, at } = await loadAuthoritiesLocked(
              tx,
              schoolScope(ctx.tenantId, access.organizationId),
              dto.student_id,
              dto.recipient_ref ?? null,
            );
            const locked = evaluateAlighting({
              state: custody.state,
              outcome: dto.outcome,
              recipient: {
                ref: dto.recipient_ref ?? null,
                verificationRef: dto.verification_ref ?? null,
                phoneNumber: dto.recipient_phone ?? null,
              },
              authorities,
              now: at,
            });
            if (locked.outcome === 'refused') {
              throw refusalException(locked.reason);
            }
          }
        : undefined,
    );
    return row instanceof LostRace ? row : alightingView(row, false);
  });
}

/** FR-001/FR-002: release needs a verified recipient on a current authority. */
export function recordAlighting(
  prisma: PrismaService,
  actor: TransportContext,
  tripId: string,
  dto: AlightingInput,
) {
  return runTransportOperation(prisma, actor, 'alight', async (ctx) => {
    const access = await resolveTripAccess(prisma, ctx, tripId);
    return settleLostRace(() => alightOnce(prisma, ctx, access, dto));
  });
}
