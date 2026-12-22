import { Prisma } from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import { createHash } from 'crypto';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  PendingMigrationException,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { CreateRequisitionDto } from './dto/requisition.dto';
import { toReqDto } from './finance-procurement.helpers';
import {
  PROCUREMENT_ROW_CURRENCY_MIGRATION,
  PURCHASE_REQUISITIONS_UNAPPLIED_OMIT,
  requisitionUnits,
} from './procurement-applied-schema.helper';

type RequisitionReplay = {
  __procurementRequisition: true;
  payload_hash: string;
  requisition_id: string;
};

function replayRecord(value: unknown): RequisitionReplay | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const row = value as Partial<RequisitionReplay>;
  return row.__procurementRequisition === true &&
    typeof row.payload_hash === 'string' &&
    typeof row.requisition_id === 'string'
    ? (row as RequisitionReplay)
    : null;
}

function payloadHash(
  dto: CreateRequisitionDto,
  organizationId: string | null,
  currency: string,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        organizationId,
        dto.title,
        dto.category,
        dto.description ?? null,
        dto.estimated_cost,
        dto.priority,
        currency,
      ]),
    )
    .digest('hex');
}

/** INV-CONC-001: one durable identity per logical requisition create. */
export function createRequisitionSerialized(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  dto: CreateRequisitionDto,
  organizationId: string | null,
  currency: string,
) {
  const hash = payloadHash(dto, organizationId, currency);
  const key = `finance:procurement-requisition:${tenantId}:${dto.client_request_id}`;
  return requireAppliedSchema(
    'Procurement requisition creation',
    PROCUREMENT_ROW_CURRENCY_MIGRATION,
    () =>
      withNaturalKeyLock(
        prisma,
        'purchase-requisition',
        [tenantId, dto.client_request_id],
        async (tx: Prisma.TransactionClient) => {
          const prior = await tx.idempotency_keys.findUnique({
            where: { key, tenant_id: tenantId },
          });
          if (prior) {
            const record = replayRecord(prior.response);
            if (
              !record ||
              prior.tenant_id !== tenantId ||
              record.payload_hash !== hash
            ) {
              throw new ConflictException(
                'client_request_id was already used for a different requisition',
              );
            }
            const replay = await tx.purchase_requisitions.findFirst({
              where: { id: record.requisition_id, tenant_id: tenantId },
              omit: PURCHASE_REQUISITIONS_UNAPPLIED_OMIT,
            });
            if (!replay) {
              throw new ConflictException(
                'The prior requisition outcome is unavailable for replay',
              );
            }
            return toReqDto({ ...replay, currency });
          }
          const data = {
            tenant_id: tenantId,
            organization_id: organizationId,
            title: dto.title,
            category: dto.category,
            description: dto.description ?? null,
            estimated_cost: dto.estimated_cost,
            priority: dto.priority,
            status: 'pending',
            requested_by: userId,
          };
          const row = await tx.purchase_requisitions.create({
            data,
            omit: PURCHASE_REQUISITIONS_UNAPPLIED_OMIT,
          });
          const storedUnit = (
            await requisitionUnits(tx, tenantId, [row.id])
          ).get(row.id);
          if (!storedUnit) {
            throw new PendingMigrationException(
              'Procurement requisition creation',
              PROCUREMENT_ROW_CURRENCY_MIGRATION,
            );
          }
          const replay: RequisitionReplay = {
            __procurementRequisition: true,
            payload_hash: hash,
            requisition_id: row.id,
          };
          const expiresAt = new Date();
          expiresAt.setUTCFullYear(expiresAt.getUTCFullYear() + 10);
          await tx.idempotency_keys.create({
            data: {
              key,
              tenant_id: tenantId,
              method: 'POST',
              path: '/finance/procurement/requisitions',
              response: replay,
              status_code: 201,
              expires_at: expiresAt,
            },
          });
          return toReqDto({ ...row, currency: storedUnit });
        },
      ),
  );
}
