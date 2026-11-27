import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { LearnerMembershipTransferAdmitDto } from './dto/learner-membership-transfer.dto';
import { writeLearnerMembershipAudit } from './learner-membership-audit.helper';
import {
  provenNoEffect,
  transferStageNotAllowed,
} from './learner-membership-errors.helper';
import { LearnerMembershipScope } from './learner-membership-scope.service';
import { advanceTransferSaga, sagaView } from './transfer-saga.helper';
import { TransferSagaService } from './transfer-saga.service';

/** NFC, case-folded, whitespace-collapsed name used only to detect a possible duplicate. */
export function normalizeLearnerName(value: string): string {
  return value
    .normalize('NFC')
    .toLocaleLowerCase('und')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The only fields a staged packet may hold, copied by name (never spread), so
 * an unmapped or sensitive property can never reach storage even if request
 * validation were relaxed (FR-018).
 */
export const TRANSFER_IN_MAPPED_FIELDS = [
  'full_name',
  'date_of_birth',
  'external_learner_ref',
] as const;

export function mappedPacket(
  dto: LearnerMembershipTransferAdmitDto,
): Record<string, string> {
  return {
    full_name: dto.packet.full_name,
    date_of_birth: dto.packet.date_of_birth,
    external_learner_ref: dto.packet.external_learner_ref,
  };
}

/**
 * Stages one minimum external record at the destination leaf (FR-018,
 * US-22.6). The packet is kept apart from local learner tables: nothing is
 * merged, overwritten or created in `students`, and a packet that may be an
 * existing learner opens a reconciliation case (saga `reconciliation_open`)
 * instead of a match. Staging grants no learner access; destination enrolment
 * stays a separate, later stage. The source is untrusted: its reference is
 * stored as evidence only, and no source relationship, guardian, payer or
 * history is imported. The response reports the saga's failed stage and the
 * stages still pending, so a partial import is never shown as complete.
 */
@Injectable()
export class TransferInService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sagas: TransferSagaService,
  ) {}

  async admit(
    tenantId: string,
    actorId: string,
    sagaId: string,
    dto: LearnerMembershipTransferAdmitDto,
  ) {
    const scope = await this.sagas.sagaScope(tenantId, actorId, sagaId);
    if (scope.capability !== 'transfer.in.admit')
      throw provenNoEffect(transferStageNotAllowed());
    const candidateId = await this.possibleDuplicate(scope, dto);
    const state = candidateId ? 'conflict' : 'staged';
    const saga = await advanceTransferSaga(this.prisma, scope, {
      sagaId,
      stage: 'admit',
      outcome: state,
      evidenceRef: dto.source_ref,
      intentId: dto.intent_id,
      digest: idempotencyFingerprint('transfer-in-admit', {
        saga_id: sagaId,
        source_ref: dto.source_ref,
        packet: mappedPacket(dto),
      }),
      effect: async (tx, current) => {
        const record = await tx.transfer_in_records.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            saga_id: current.id,
            source_ref: dto.source_ref,
            staged_payload: mappedPacket(dto) as Prisma.InputJsonValue,
            reconciliation_state: state,
            candidate_learner_id: candidateId,
            created_by: scope.actorId,
          },
          select: { id: true },
        });
        await writeLearnerMembershipAudit(
          tx,
          scope,
          'transfer.in.staged',
          'TransferInRecord',
          record.id,
          {
            saga_id: current.id,
            reconciliation_state: state,
          },
        );
      },
    });
    const stored = await this.prisma.transfer_in_records.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        saga_id: saga.id,
      },
      orderBy: { created_at: 'desc' },
      select: { id: true, reconciliation_state: true },
    });
    return {
      ...sagaView(saga),
      transfer_in_record_id: stored?.id ?? null,
      reconciliation_state: stored?.reconciliation_state ?? null,
    };
  }

  /**
   * A local learner of this leaf with the same date of birth and normalized
   * name is a possible duplicate. It is returned only as a reconciliation hint:
   * it is never merged into, updated or exposed to the packet's source.
   */
  private async possibleDuplicate(
    scope: LearnerMembershipScope,
    dto: LearnerMembershipTransferAdmitDto,
  ): Promise<string | null> {
    const candidates = await this.prisma.students.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        date_of_birth: new Date(`${dto.packet.date_of_birth}T00:00:00.000Z`),
        deleted_at: null,
      },
      take: 50,
      select: {
        id: true,
        first_name: true,
        middle_name: true,
        last_name: true,
      },
    });
    const name = normalizeLearnerName(dto.packet.full_name);
    const match = candidates.find(
      (c) =>
        normalizeLearnerName(
          [c.first_name, c.middle_name, c.last_name].filter(Boolean).join(' '),
        ) === name ||
        normalizeLearnerName(`${c.first_name} ${c.last_name}`) === name,
    );
    return match?.id ?? null;
  }
}
