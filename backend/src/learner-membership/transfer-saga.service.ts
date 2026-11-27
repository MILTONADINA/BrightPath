import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TRANSFER_READ_CAPABILITIES } from '../common/capabilities/learner-membership.capabilities';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import {
  LearnerMembershipTransferCompensationDto,
  LearnerMembershipTransferDecisionDto,
  LearnerMembershipTransferHandoverDto,
  LearnerMembershipTransferListQueryDto,
  LearnerMembershipTransferOpenDto,
} from './dto/learner-membership-transfer.dto';
import { writeLearnerMembershipAudit } from './learner-membership-audit.helper';
import {
  capabilityNotGranted,
  intentReusedWithDifferentRequest,
  provenNoEffect,
  runMembershipEffect,
} from './learner-membership-errors.helper';
import { LearnerMembershipScope, LearnerMembershipScopeService } from './learner-membership-scope.service';
import { assertLearnerAtLeaf, closeMembership, loadActiveMembership } from './learner-membership-transition.helper';
import { HANDOVER_STAGE, SAGA_SELECT, advanceTransferSaga, loadSaga, sagaView, todayAsDate } from './transfer-saga.helper';

const capabilityFor = (direction: string) => (direction === 'out' ? 'transfer.out.issue' : 'transfer.in.admit');
const noEffect = (error: unknown): never => {
  throw provenNoEffect(error);
};

/**
 * External transfer saga stages (FR-011, US-22.6, US-22.7). Authority is
 * re-resolved at every stage, so a revoked grant refuses the next stage. The
 * source membership of a transfer-out is closed only at its own source-closure
 * stage, after the effective handover; it is closed, never deleted, so a
 * compensation keeps the whole source history. A transfer-in never creates
 * destination access: its destination enrolment stays pending on
 * BP-ENROLMENT-CREATE-001. A sibling leaf sees nothing: every read and write
 * predicates the caller's own leaf.
 */
@Injectable()
export class TransferSagaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scopes: LearnerMembershipScopeService,
  ) {}

  async open(tenantId: string, actorId: string, dto: LearnerMembershipTransferOpenDto) {
    const scope = await this.scopes.resolve(tenantId, actorId, capabilityFor(dto.direction));
    const learnerId = dto.direction === 'out' ? (dto.learner_id ?? null) : null;
    const digest = idempotencyFingerprint('transfer-open', {
      organization_id: scope.organizationId,
      direction: dto.direction,
      learner_id: learnerId,
      counterpart_ref: dto.counterpart_ref,
    });
    return runMembershipEffect(this.prisma, 'transfer-open', [tenantId, dto.intent_id], async (tx) => {
      const replay = await tx.transfer_sagas.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
        select: { ...SAGA_SELECT, organization_id: true, request_digest: true },
      });
      if (replay) {
        if (replay.request_digest !== digest || replay.organization_id !== scope.organizationId) {
          throw intentReusedWithDifferentRequest();
        }
        return sagaView(replay);
      }
      if (learnerId) await assertLearnerAtLeaf(tx, scope, learnerId);
      const saga = await tx.transfer_sagas.create({
        data: {
          tenant_id: tenantId,
          organization_id: scope.organizationId,
          direction: dto.direction,
          learner_id: learnerId,
          counterpart_ref: dto.counterpart_ref,
          state: 'requested',
          created_by: actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
        select: SAGA_SELECT,
      });
      await writeLearnerMembershipAudit(tx, scope, 'transfer.stage.advanced', 'TransferSaga', saga.id, {
        stage: 'request',
        to_state: 'requested',
        direction: saga.direction,
        intent_id: dto.intent_id,
      });
      return sagaView(saga);
    });
  }

  async decide(
    tenantId: string,
    actorId: string,
    sagaId: string,
    side: 'source_decision' | 'destination_decision',
    dto: LearnerMembershipTransferDecisionDto,
  ) {
    const scope = await this.sagaScope(tenantId, actorId, sagaId);
    const saga = await advanceTransferSaga(this.prisma, scope, {
      sagaId,
      stage: side,
      outcome: dto.decision,
      evidenceRef: dto.evidence_ref,
      intentId: dto.intent_id,
      digest: idempotencyFingerprint(`transfer-${side}`, { saga_id: sagaId, decision: dto.decision, evidence_ref: dto.evidence_ref }),
    });
    return sagaView(saga);
  }

  async handover(tenantId: string, actorId: string, sagaId: string, dto: LearnerMembershipTransferHandoverDto) {
    const scope = await this.sagaScope(tenantId, actorId, sagaId);
    const { stage, outcome } = HANDOVER_STAGE[dto.step];
    const saga = await advanceTransferSaga(this.prisma, scope, {
      sagaId,
      stage,
      outcome,
      evidenceRef: dto.evidence_ref,
      intentId: dto.intent_id,
      digest: idempotencyFingerprint('transfer-handover', { saga_id: sagaId, step: dto.step, evidence_ref: dto.evidence_ref }),
      effect: async (tx, current) => {
        if (current.direction !== 'out' || dto.step !== 'source_closed' || !current.learner_id) return;
        const active = await loadActiveMembership(tx, scope, current.learner_id);
        await closeMembership(tx, scope, active.id, 'transferred_out', await todayAsDate(this.prisma, tenantId), current.id, current.learner_id);
      },
    });
    return sagaView(saga);
  }

  /** Appends a compensation stage; no membership, stage or packet row is deleted or rewritten. */
  async compensate(tenantId: string, actorId: string, sagaId: string, dto: LearnerMembershipTransferCompensationDto) {
    const scope = await this.sagaScope(tenantId, actorId, sagaId);
    const saga = await advanceTransferSaga(this.prisma, scope, {
      sagaId,
      stage: 'compensation',
      outcome: dto.reason_class,
      evidenceRef: dto.evidence_ref,
      intentId: dto.intent_id,
      digest: idempotencyFingerprint('transfer-compensation', {
        saga_id: sagaId,
        reason_class: dto.reason_class,
        evidence_ref: dto.evidence_ref,
      }),
    });
    return sagaView(saga);
  }

  async get(tenantId: string, actorId: string, sagaId: string) {
    const scope = await this.scopes.resolveAny(tenantId, actorId, TRANSFER_READ_CAPABILITIES);
    const saga = await loadSaga(this.prisma, scope, sagaId).catch(noEffect);
    const stages = await this.prisma.transfer_stages.findMany({
      where: { tenant_id: scope.tenantId, organization_id: scope.organizationId, saga_id: saga.id },
      orderBy: { created_at: 'asc' },
      take: 101,
      select: { stage: true, outcome: true, from_state: true, to_state: true, created_at: true },
    });
    return {
      ...sagaView(saga),
      stages: stages.slice(0, 100).map((s) => ({ ...s, created_at: s.created_at.toISOString() })),
      stages_complete: stages.length <= 100,
    };
  }

  async list(tenantId: string, actorId: string, query: LearnerMembershipTransferListQueryDto) {
    const scope = await this.scopes.resolveAny(tenantId, actorId, TRANSFER_READ_CAPABILITIES);
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.transfer_sagas.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        ...(query.state ? { state: query.state } : {}),
        ...(query.direction ? { direction: query.direction } : {}),
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      select: SAGA_SELECT,
    });
    const page = rows.slice(0, limit);
    return {
      data: page.map(sagaView),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
      complete: rows.length <= limit,
    };
  }

  /** Leaf from a transfer grant; the saga's own direction capability is then required in that leaf. */
  async sagaScope(tenantId: string, actorId: string, sagaId: string): Promise<LearnerMembershipScope> {
    const scope = await this.scopes.resolveAny(tenantId, actorId, TRANSFER_READ_CAPABILITIES);
    const saga = await loadSaga(this.prisma, scope, sagaId).catch(noEffect);
    const capability = capabilityFor(saga.direction);
    if (!(await this.scopes.holdsInLeaf(scope, capability))) throw provenNoEffect(capabilityNotGranted());
    return { ...scope, capability };
  }
}
