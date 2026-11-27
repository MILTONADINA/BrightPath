import { Inject, Injectable, Optional } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { LearnerMembershipTransferExportDto } from './dto/learner-membership-transfer.dto';
import { writeLearnerMembershipAudit } from './learner-membership-audit.helper';
import {
  provenNoEffect,
  transferPacketFieldNotApproved,
  transferRecipientUnconfirmed,
  transferStageNotAllowed,
} from './learner-membership-errors.helper';
import {
  InjectApprovedHandoverFields,
  handoverResolverFor,
} from './transfer-handover-fields';
import {
  SandboxTransferCounterpart,
  TRANSFER_COUNTERPART,
  type TransferCounterpartPort,
  advanceTransferSaga,
  sagaView,
} from './transfer-saga.helper';
import { TransferSagaService } from './transfer-saga.service';

export const IRREVERSIBLE_DOWNLOAD_WARNING =
  'Once downloaded by the recipient, this packet cannot be recalled.';

/**
 * Issues one minimum handover packet to a confirmed external destination
 * (FR-019, US-22.7) under the BP-EXPORT-001 controls: recipient/destination
 * confirmation, recorded consent or lawful basis, a future expiry and the
 * irreversible-download acknowledgement are all required, and only fields in
 * the owner-approved minimum packet are resolved. No debt, invoice, library,
 * clinical or conduct table is read, so unrelated debt or custody can neither
 * block the lawful transfer nor enter the packet. The values are returned once
 * in this response; a replay returns field keys only. The external institution
 * is reached only through the counterpart adapter port (sandbox: no live call).
 */
@Injectable()
export class TransferHandoverService {
  private readonly counterpart: TransferCounterpartPort;

  constructor(
    private readonly prisma: PrismaService,
    private readonly sagas: TransferSagaService,
    @InjectApprovedHandoverFields()
    private readonly approved: ReadonlySet<string>,
    @Optional()
    @Inject(TRANSFER_COUNTERPART)
    counterpart?: TransferCounterpartPort,
  ) {
    this.counterpart = counterpart ?? new SandboxTransferCounterpart();
  }

  async issue(
    tenantId: string,
    actorId: string,
    sagaId: string,
    dto: LearnerMembershipTransferExportDto,
  ) {
    const scope = await this.sagas.sagaScope(tenantId, actorId, sagaId);
    if (scope.capability !== 'transfer.out.issue')
      throw provenNoEffect(transferStageNotAllowed());
    const expiresAt = new Date(dto.expires_at);
    if (
      dto.irreversible_download_acknowledged !== true ||
      !(expiresAt.getTime() > Date.now())
    ) {
      throw provenNoEffect(transferRecipientUnconfirmed());
    }
    if (
      dto.fields.some(
        (field) => !this.approved.has(field) || !handoverResolverFor(field),
      )
    ) {
      throw provenNoEffect(transferPacketFieldNotApproved());
    }
    const fields = [...dto.fields].sort();
    const digest = idempotencyFingerprint('transfer-export', {
      saga_id: sagaId,
      fields,
      recipient_confirmation_ref: dto.recipient_confirmation_ref,
      basis_ref: dto.basis_ref,
      expires_at: expiresAt.toISOString(),
    });
    let issued: {
      packetId: string;
      values: Record<string, string | null>;
    } | null = null;
    const saga = await advanceTransferSaga(this.prisma, scope, {
      sagaId,
      stage: 'export',
      outcome: 'issued',
      evidenceRef: dto.recipient_confirmation_ref,
      intentId: dto.intent_id,
      digest,
      effect: async (tx, current) => {
        if (current.direction !== 'out' || !current.learner_id)
          throw transferStageNotAllowed();
        const values: Record<string, string | null> = {};
        for (const field of fields) {
          values[field] = await (
            handoverResolverFor(field) as NonNullable<
              ReturnType<typeof handoverResolverFor>
            >
          )(tx, scope, current.learner_id);
        }
        const packet = await tx.handover_packets.create({
          data: {
            tenant_id: scope.tenantId,
            organization_id: scope.organizationId,
            saga_id: current.id,
            approved_fields: fields,
            payload: values as Prisma.InputJsonValue,
            recipient_confirmation_ref: dto.recipient_confirmation_ref,
            basis_ref: dto.basis_ref,
            expires_at: expiresAt,
            irreversible_download_acknowledged: true,
            issued_by: scope.actorId,
          },
          select: { id: true },
        });
        await writeLearnerMembershipAudit(
          tx,
          scope,
          'transfer.handover.issued',
          'HandoverPacket',
          packet.id,
          {
            saga_id: current.id,
            field_count: fields.length,
            intent_id: dto.intent_id,
          },
        );
        issued = { packetId: packet.id, values };
      },
    });
    const first = issued as {
      packetId: string;
      values: Record<string, string | null>;
    } | null;
    // After commit only: a delivery failure can never roll back or duplicate
    // the issued packet, and the sandbox adapter makes no external call.
    const delivery = first
      ? await this.counterpart
          .deliverHandoverPacket({
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            sagaId: saga.id,
            counterpartRef: saga.counterpart_ref,
            packetId: first.packetId,
            fields,
            expiresAt,
          })
          .catch(() => ({ status: 'not_dispatched' as const, reference: null }))
      : null;
    return {
      ...sagaView(saga),
      packet: {
        fields,
        values: first?.values ?? null,
        expires_at: expiresAt.toISOString(),
      },
      delivery,
      irreversible_download_warning: IRREVERSIBLE_DOWNLOAD_WARNING,
    };
  }
}
