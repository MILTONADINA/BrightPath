import { Injectable } from '@nestjs/common';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertSameRecordIntent,
  recordIntentDigest,
  recordNotFound,
  withRecordSchema,
  writeRecordAudit,
} from '../record-boundary-common.helper';
import {
  TRANSFER_OPS,
  assertLeafAuthority,
  assertSiblingLeafSchools,
  assertTransferApproved,
  holdsLeafAuthority,
  resolveTransferRoleRows,
  transferLeafSchoolIds,
} from './transfer-access.helper';
import { decideTransfer, loadTransfer } from './transfer-decision.helper';
import {
  INTERNAL_TRANSFERS_MIGRATION,
  transferDestinationView,
  transferSourceView,
  type InternalTransferRow,
} from './transfer-record.helper';
import {
  assertLearnerAtSource,
  assertNoOpenTransfer,
  mapTransferRequestWriteError,
} from './transfer-request.helper';
import { RecordBoundariesTransferCreateRequestDto } from './dto/transfer-request.dto';
import {
  RecordBoundariesTransferDestinationDecisionDto,
  RecordBoundariesTransferSourceDecisionDto,
} from './dto/transfer-decision.dto';

/**
 * Internal learner transfer between two sibling leaf schools of one tenant
 * (BP-TRANSFER-INTERNAL-001; FR-035, FR-036; BLUEPRINT 7.5).
 *
 * List C in FIRST_SCHOOL_PORTAL_V1: every write refuses with
 * TRANSFER_INTERNAL_NOT_APPROVED as its first statement. When a later profile
 * admits it: the request needs source leaf authority; the source and destination
 * decisions are separate operations by distinct actors with their own leaf
 * authority; only the packet crosses; nothing outside internal_transfers and
 * audit_logs is written, so source history, debt and conduct stay at the source
 * and no guardian or payer grant is linked.
 */
@Injectable()
export class TransfersService {
  constructor(private readonly prisma: PrismaService) {}

  async request(
    tenantId: string,
    actorId: string,
    dto: RecordBoundariesTransferCreateRequestDto,
  ) {
    assertTransferApproved(TRANSFER_OPS.REQUEST);
    const rows = await resolveTransferRoleRows(this.prisma, tenantId, actorId);
    assertLeafAuthority(rows, TRANSFER_OPS.REQUEST, dto.organization_id);
    const digest = recordIntentDigest(TRANSFER_OPS.REQUEST, dto);

    return withRecordSchema(INTERNAL_TRANSFERS_MIGRATION, () =>
      withNaturalKeyLock(
        this.prisma,
        'internal-transfer-request',
        [tenantId, dto.learner_id],
        async (tx) => {
          const replay = await tx.internal_transfers.findFirst({
            where: {
              tenant_id: tenantId,
              organization_id: dto.organization_id,
              request_intent_id: dto.intent_id,
            },
          });
          if (replay) {
            assertSameRecordIntent(replay.request_digest, digest);
            return transferSourceView(replay as InternalTransferRow);
          }
          await assertSiblingLeafSchools(
            tx,
            tenantId,
            dto.organization_id,
            dto.destination_organization_id,
          );
          await assertLearnerAtSource(
            tx,
            tenantId,
            dto.organization_id,
            dto.learner_id,
          );
          await assertNoOpenTransfer(
            tx,
            tenantId,
            dto.organization_id,
            dto.learner_id,
          );

          const row = await tx.internal_transfers
            .create({
              data: {
                tenant_id: tenantId,
                organization_id: dto.organization_id,
                destination_organization_id: dto.destination_organization_id,
                learner_id: dto.learner_id,
                effective_date: new Date(`${dto.effective_date}T00:00:00.000Z`),
                state: 'requested',
                requested_by: actorId,
                request_intent_id: dto.intent_id,
                request_digest: digest,
              },
            })
            .catch((error: unknown) => {
              throw mapTransferRequestWriteError(error);
            });
          await writeRecordAudit(tx, {
            tenantId,
            organizationId: dto.organization_id,
            actorId,
            action: 'transfer.requested',
            resourceType: 'internal_transfer',
            resourceId: row.id,
            changes: {
              destination_organization_id: dto.destination_organization_id,
              effective_date: dto.effective_date,
              intent_id: dto.intent_id,
            },
          });
          return transferSourceView(row as InternalTransferRow);
        },
      ),
    );
  }

  sourceDecision(
    tenantId: string,
    actorId: string,
    transferId: string,
    dto: RecordBoundariesTransferSourceDecisionDto,
  ) {
    return decideTransfer(
      this.prisma,
      'source',
      tenantId,
      actorId,
      transferId,
      dto,
    );
  }

  destinationDecision(
    tenantId: string,
    actorId: string,
    transferId: string,
    dto: RecordBoundariesTransferDestinationDecisionDto,
  ) {
    return decideTransfer(
      this.prisma,
      'destination',
      tenantId,
      actorId,
      transferId,
      dto,
    );
  }

  /** Each school sees its own view; the destination never sees source detail. */
  async read(tenantId: string, actorId: string, transferId: string) {
    const rows = await resolveTransferRoleRows(this.prisma, tenantId, actorId);
    return withRecordSchema(INTERNAL_TRANSFERS_MIGRATION, async () => {
      const row = await loadTransfer(
        this.prisma,
        tenantId,
        transferId,
        transferLeafSchoolIds(rows),
      );
      if (holdsLeafAuthority(rows, TRANSFER_OPS.READ, row.organization_id)) {
        return transferSourceView(row);
      }
      const destination = row.destination_organization_id;
      if (holdsLeafAuthority(rows, TRANSFER_OPS.READ, destination)) {
        return transferDestinationView(row);
      }
      throw recordNotFound();
    });
  }
}
