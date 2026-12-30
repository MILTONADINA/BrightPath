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
import {
  capabilityNotGranted,
  provenNoEffect,
  runMembershipEffect,
} from './learner-membership-errors.helper';
import {
  LearnerMembershipScope,
  LearnerMembershipScopeService,
} from './learner-membership-scope.service';
import { loadSaga } from './transfer-saga.helper';
import {
  compensateStage,
  decideStage,
  handoverStage,
  listSagas,
  noEffect,
  openInTx,
  readSaga,
} from './transfer-saga-stages.helper';

const capabilityFor = (direction: string) =>
  direction === 'out' ? 'transfer.out.issue' : 'transfer.in.admit';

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

  async open(
    tenantId: string,
    actorId: string,
    dto: LearnerMembershipTransferOpenDto,
  ) {
    const scope = await this.scopes.resolve(
      tenantId,
      actorId,
      capabilityFor(dto.direction),
    );
    const learnerId = dto.direction === 'out' ? (dto.learner_id ?? null) : null;
    const digest = idempotencyFingerprint('transfer-open', {
      organization_id: scope.organizationId,
      direction: dto.direction,
      learner_id: learnerId,
      counterpart_ref: dto.counterpart_ref,
    });
    return runMembershipEffect(
      this.prisma,
      'transfer-open',
      [tenantId, dto.intent_id],
      async (tx) =>
        openInTx(tx, scope, tenantId, actorId, dto, learnerId, digest),
    );
  }

  async decide(
    tenantId: string,
    actorId: string,
    sagaId: string,
    side: 'source_decision' | 'destination_decision',
    dto: LearnerMembershipTransferDecisionDto,
  ) {
    const scope = await this.sagaScope(tenantId, actorId, sagaId);
    return decideStage(this.prisma, scope, sagaId, side, dto);
  }

  async handover(
    tenantId: string,
    actorId: string,
    sagaId: string,
    dto: LearnerMembershipTransferHandoverDto,
  ) {
    const scope = await this.sagaScope(tenantId, actorId, sagaId);
    return handoverStage(this.prisma, scope, tenantId, sagaId, dto);
  }

  /** Appends a compensation stage; no membership, stage or packet row is deleted or rewritten. */
  async compensate(
    tenantId: string,
    actorId: string,
    sagaId: string,
    dto: LearnerMembershipTransferCompensationDto,
  ) {
    const scope = await this.sagaScope(tenantId, actorId, sagaId);
    return compensateStage(this.prisma, scope, sagaId, dto);
  }

  async get(tenantId: string, actorId: string, sagaId: string) {
    const scope = await this.scopes.resolveAny(
      tenantId,
      actorId,
      TRANSFER_READ_CAPABILITIES,
    );
    return readSaga(this.prisma, scope, sagaId);
  }

  async list(
    tenantId: string,
    actorId: string,
    query: LearnerMembershipTransferListQueryDto,
  ) {
    const scope = await this.scopes.resolveAny(
      tenantId,
      actorId,
      TRANSFER_READ_CAPABILITIES,
    );
    return listSagas(this.prisma, scope, query);
  }

  /** Leaf from a transfer grant; the saga's own direction capability is then required in that leaf. */
  async sagaScope(
    tenantId: string,
    actorId: string,
    sagaId: string,
  ): Promise<LearnerMembershipScope> {
    const scope = await this.scopes.resolveAny(
      tenantId,
      actorId,
      TRANSFER_READ_CAPABILITIES,
    );
    const saga = await loadSaga(this.prisma, scope, sagaId).catch(noEffect);
    const capability = capabilityFor(saga.direction);
    if (!(await this.scopes.holdsInLeaf(scope, capability)))
      throw provenNoEffect(capabilityNotGranted());
    return { ...scope, capability };
  }
}
