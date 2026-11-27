import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { writeLearnerMembershipAudit } from './learner-membership-audit.helper';
import {
  intentReusedWithDifferentRequest,
  membershipResourceNotFound,
  runMembershipEffect,
  transferStageNotAllowed,
} from './learner-membership-errors.helper';
import type { LearnerMembershipScope } from './learner-membership-scope.service';

/**
 * External-transfer saga (FR-011): each stage is a distinct, append-only row
 * and the saga state only moves along these edges, in the order request,
 * source decision, destination decision, (packet export,) effective handover,
 * source closure, destination enrolment. Pending, refused or failed states
 * grant no destination access; no edge deletes or rewrites source history; a
 * compensation is appended, never an erasure. One saga row exists per
 * BrightPath side: `out` when this leaf is the source, `in` when it is the
 * destination; the external counterpart is only ever an opaque reference.
 */
type Edges = Readonly<Record<string, Readonly<Record<string, string>>>>;

export const TRANSFER_TRANSITIONS: Readonly<Record<'out' | 'in', Edges>> = {
  out: {
    requested: {
      'source_decision:approve': 'source_approved',
      'source_decision:refuse': 'source_refused',
    },
    source_approved: {
      'destination_decision:approve': 'destination_accepted',
      'destination_decision:refuse': 'destination_rejected',
    },
    destination_accepted: { 'export:issued': 'packet_issued' },
    packet_issued: { 'handover:effective': 'handed_over' },
    handed_over: { 'handover:source_closed': 'source_closed' },
    source_closed: {
      'handover:destination_enrolled': 'completed',
      'handover:destination_failed': 'destination_failed',
    },
    // A failed destination import may be retried once the counterpart confirms.
    destination_failed: { 'handover:destination_enrolled': 'completed' },
  },
  in: {
    requested: {
      'source_decision:approve': 'source_approved',
      'source_decision:refuse': 'source_refused',
    },
    source_approved: {
      'admit:staged': 'staged',
      'admit:conflict': 'reconciliation_open',
    },
    staged: {
      'destination_decision:approve': 'destination_accepted',
      'destination_decision:refuse': 'destination_rejected',
    },
    // A possible duplicate is never merged; resolving it as "same" or "new"
    // learner needs the feature-21 identity rules, so only refusal is open.
    reconciliation_open: {
      'destination_decision:refuse': 'destination_rejected',
    },
    destination_accepted: { 'handover:effective': 'handed_over' },
    handed_over: {
      'handover:source_closed': 'source_closed',
      'handover:destination_failed': 'destination_failed',
    },
    // handover:destination_enrolled is deliberately absent: the local
    // enrolment is BP-ENROLMENT-CREATE-001 (BPA-RECORD-BOUNDARIES), so a
    // transfer-in can never claim completion or grant access from here.
    source_closed: { 'handover:destination_failed': 'destination_failed' },
  },
};

/** States after which nothing, not even a compensation, may follow. */
export const TRANSFER_TERMINAL_STATES: ReadonlySet<string> = new Set([
  'completed',
  'compensated',
  'source_refused',
  'destination_rejected',
]);

/** States that record a refused or failed stage. */
const FAILED_STAGE_OF: Readonly<Record<string, string>> = {
  source_refused: 'source_decision',
  destination_rejected: 'destination_decision',
  destination_failed: 'destination_enrolment',
};

/** Only this state is a completed transfer; every other state is pending, refused or failed. */
export const TRANSFER_COMPLETED_STATE = 'completed';

export function nextTransferState(
  direction: string,
  state: string,
  stage: string,
  outcome: string,
): string | null {
  if (stage === 'compensation')
    return TRANSFER_TERMINAL_STATES.has(state) ? null : 'compensated';
  const edges = TRANSFER_TRANSITIONS[direction as 'out' | 'in'];
  return edges?.[state]?.[`${stage}:${outcome}`] ?? null;
}

/**
 * Conceptual saga stage of a stored (stage, outcome) edge. The persisted
 * `transfer_stages.stage` vocabulary keeps the three handover-side stages
 * under `handover`, told apart by outcome, while each still moves the saga to
 * its own distinct state.
 */
export function conceptualStage(edge: string): string {
  const [stage, outcome] = edge.split(':');
  if (stage !== 'handover') return stage;
  if (outcome === 'source_closed') return 'source_closure';
  if (outcome === 'destination_enrolled' || outcome === 'destination_failed')
    return 'destination_enrolment';
  return 'handover';
}

/** The stages that may be recorded next from `state` (derived from the edges only). */
export function nextTransferStages(direction: string, state: string): string[] {
  const edges = TRANSFER_TRANSITIONS[direction as 'out' | 'in']?.[state] ?? {};
  const stages = new Set(Object.keys(edges).map(conceptualStage));
  if (!TRANSFER_TERMINAL_STATES.has(state)) stages.add('compensation');
  return [...stages];
}

export interface SagaRow {
  id: string;
  direction: string;
  state: string;
  learner_id: string | null;
  counterpart_ref: string;
  created_at: Date;
}

export const SAGA_SELECT = {
  id: true,
  direction: true,
  state: true,
  learner_id: true,
  counterpart_ref: true,
  created_at: true,
} as const;

export interface SagaStageInput {
  sagaId: string;
  stage: string;
  outcome: string;
  evidenceRef: string;
  intentId: string;
  digest: string;
  effect?: (tx: Prisma.TransactionClient, saga: SagaRow) => Promise<void>;
}

/**
 * Advances one saga by one stage under the stage's own intent (ZERO_OR_ONE per
 * stage). `effect` runs inside the same transaction before the state moves, so
 * a failed effect leaves the saga and its stages unchanged; a coded refusal is
 * marked as proven to have written nothing. A replay returns the saga's
 * current state without a second stage row.
 */
export async function advanceTransferSaga(
  prisma: PrismaService,
  scope: LearnerMembershipScope,
  input: SagaStageInput,
): Promise<SagaRow> {
  return runMembershipEffect(
    prisma,
    'transfer-stage',
    [scope.tenantId, input.intentId],
    async (tx) => {
      const replay = await tx.transfer_stages.findFirst({
        where: { tenant_id: scope.tenantId, intent_id: input.intentId },
        select: { saga_id: true, organization_id: true, request_digest: true },
      });
      if (replay) {
        if (
          replay.request_digest !== input.digest ||
          replay.organization_id !== scope.organizationId ||
          replay.saga_id !== input.sagaId
        ) {
          throw intentReusedWithDifferentRequest();
        }
        return loadSaga(tx, scope, replay.saga_id);
      }
      const saga = await loadSaga(tx, scope, input.sagaId);
      const next = nextTransferState(
        saga.direction,
        saga.state,
        input.stage,
        input.outcome,
      );
      if (!next) throw transferStageNotAllowed();
      if (input.effect) await input.effect(tx, saga);

      const moved = await tx.transfer_sagas.updateMany({
        where: {
          id: saga.id,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          state: saga.state,
        },
        data: { state: next },
      });
      if (moved.count !== 1) throw transferStageNotAllowed();
      await tx.transfer_stages.create({
        data: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          saga_id: saga.id,
          stage: input.stage,
          outcome: input.outcome,
          from_state: saga.state,
          to_state: next,
          evidence_ref: input.evidenceRef,
          recorded_by: scope.actorId,
          intent_id: input.intentId,
          request_digest: input.digest,
        },
      });
      const event =
        input.stage === 'compensation'
          ? 'transfer.stage.compensated'
          : FAILED_STAGE_OF[next]
            ? 'transfer.stage.failed'
            : 'transfer.stage.advanced';
      await writeLearnerMembershipAudit(
        tx,
        scope,
        event,
        'TransferSaga',
        saga.id,
        {
          stage: input.stage,
          outcome: input.outcome,
          from_state: saga.state,
          to_state: next,
          intent_id: input.intentId,
        },
      );
      return { ...saga, state: next };
    },
  );
}

export async function loadSaga(
  tx: Prisma.TransactionClient | PrismaService,
  scope: Pick<LearnerMembershipScope, 'tenantId' | 'organizationId'>,
  sagaId: string,
): Promise<SagaRow> {
  const saga = await tx.transfer_sagas.findFirst({
    where: {
      id: sagaId,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
    },
    select: SAGA_SELECT,
  });
  if (!saga) throw membershipResourceNotFound();
  return saga;
}

/**
 * Saga projection: identifiers and states only, never the learner profile or
 * a staged packet. `completed` is true only in the completed state, so a
 * pending, refused or failed saga can never be shown as a completed handover.
 */
export function sagaView(saga: SagaRow) {
  return {
    id: saga.id,
    direction: saga.direction,
    state: saga.state,
    completed: saga.state === TRANSFER_COMPLETED_STATE,
    failed_stage: FAILED_STAGE_OF[saga.state] ?? null,
    next_stages: nextTransferStages(saga.direction, saga.state),
    // This feature never grants destination access: a transfer-in's local
    // enrolment belongs to BP-ENROLMENT-CREATE-001 and a transfer-out's
    // destination is an external institution.
    destination_access: 'none' as const,
    learner_id: saga.learner_id,
    counterpart_ref: saga.counterpart_ref,
    created_at: saga.created_at.toISOString(),
  };
}

/**
 * Adapter to an external counterpart institution (FR-011, FR-019). The
 * external side is reached only through this port; the packet travels by
 * reference (its id and field keys), never as values in the call. No live
 * adapter exists: the sandbox below dispatches nothing and says so, and the
 * issuer hands the packet over by the approved manual route.
 */
export interface TransferCounterpartPort {
  deliverHandoverPacket(input: {
    tenantId: string;
    organizationId: string;
    sagaId: string;
    counterpartRef: string;
    packetId: string;
    fields: readonly string[];
    expiresAt: Date;
  }): Promise<{
    status: 'not_dispatched' | 'dispatched';
    reference: string | null;
  }>;
}

export const TRANSFER_COUNTERPART = Symbol('TRANSFER_COUNTERPART');

@Injectable()
export class SandboxTransferCounterpart implements TransferCounterpartPort {
  deliverHandoverPacket(): Promise<{
    status: 'not_dispatched';
    reference: null;
  }> {
    return Promise.resolve({ status: 'not_dispatched', reference: null });
  }
}

/** Each handover-side step moves the saga to its own distinct state (FR-011). */
export const HANDOVER_STAGE: Readonly<
  Record<string, { stage: 'handover'; outcome: string }>
> = {
  effective: { stage: 'handover', outcome: 'effective' },
  source_closed: { stage: 'handover', outcome: 'source_closed' },
  destination_enrolled: { stage: 'handover', outcome: 'destination_enrolled' },
  destination_failed: { stage: 'handover', outcome: 'destination_failed' },
};

/** Tenant calendar day; UTC midnight is only the Prisma @db.Date boundary. */
export const todayAsDate = (
  prisma: PrismaService,
  tenantId: string,
): Promise<Date> => startOfTenantLocalDay(prisma, tenantId);
