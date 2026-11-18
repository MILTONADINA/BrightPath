import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  assertSameRecordIntent,
  recordIntentDigest,
  recordNotFound,
  withRecordSchema,
  writeRecordAudit,
  type RecordBoundaryDb,
} from '../record-boundary-common.helper';
import {
  TRANSFER_OPS,
  assertIndependentDecision,
  assertLeafAuthority,
  assertSiblingLeafSchools,
  assertTransferApproved,
  resolveTransferRoleRows,
  transferLeafSchoolIds,
} from './transfer-access.helper';
import {
  INTERNAL_TRANSFERS_MIGRATION,
  nextState,
  transferDestinationView,
  transferSourceView,
  transferStateConflict,
  type InternalTransferRow,
} from './transfer-record.helper';

export type TransferSide = 'source' | 'destination';

export interface TransferDecisionInput {
  decision: string;
  reason?: string;
  intent_id: string;
}

const SIDE = {
  source: {
    operation: TRANSFER_OPS.SOURCE_DECIDE,
    expectedState: 'requested',
    view: transferSourceView,
  },
  destination: {
    operation: TRANSFER_OPS.DESTINATION_DECIDE,
    expectedState: 'source_approved',
    view: transferDestinationView,
  },
} as const;

function decisionColumns(
  side: TransferSide,
  actorId: string,
  dto: TransferDecisionInput,
  digest: string,
) {
  const at = new Date();
  if (side === 'source') {
    return {
      state: nextState(side, dto.decision),
      source_decision: dto.decision,
      source_decided_by: actorId,
      source_decided_at: at,
      source_reason: dto.reason ?? null,
      source_intent_id: dto.intent_id,
      source_digest: digest,
    };
  }
  return {
    state: nextState(side, dto.decision),
    destination_decision: dto.decision,
    destination_decided_by: actorId,
    destination_decided_at: at,
    destination_reason: dto.reason ?? null,
    destination_intent_id: dto.intent_id,
    destination_digest: digest,
  };
}

/**
 * One source or destination decision (FR-035). Each side is decided by a
 * distinct actor holding the leaf authority of its own school; a replay of the
 * same intent returns the same decision; a decision against a moved state is a
 * typed conflict. The transition and its audit row commit together. Nothing
 * outside internal_transfers and audit_logs is written (FR-036).
 * Async so a profile refusal is a rejected promise, like request(), never a
 * synchronous throw out of a promise-returning service method.
 */
export async function decideTransfer(
  prisma: PrismaService,
  side: TransferSide,
  tenantId: string,
  actorId: string,
  transferId: string,
  dto: TransferDecisionInput,
) {
  const rule = SIDE[side];
  assertTransferApproved(rule.operation);
  const digest = recordIntentDigest(rule.operation, dto, {
    transfer_id: transferId,
  });
  return withRecordSchema(INTERNAL_TRANSFERS_MIGRATION, () =>
    withNaturalKeyLock(
      prisma,
      'internal-transfer-decision',
      [tenantId, transferId],
      async (tx) => {
        const rows = await resolveTransferRoleRows(tx, tenantId, actorId);
        const leafIds = transferLeafSchoolIds(rows);
        const row = await loadTransfer(tx, tenantId, transferId, leafIds);
        const school =
          side === 'source'
            ? row.organization_id
            : row.destination_organization_id;
        assertLeafAuthority(rows, rule.operation, school);

        const storedIntent =
          side === 'source' ? row.source_intent_id : row.destination_intent_id;
        if (storedIntent !== null) {
          if (storedIntent !== dto.intent_id) throw transferStateConflict();
          assertSameRecordIntent(
            side === 'source' ? row.source_digest : row.destination_digest,
            digest,
          );
          return rule.view(row);
        }
        if (row.state !== rule.expectedState) throw transferStateConflict();
        if (side === 'destination') {
          assertIndependentDecision(row.source_decided_by, actorId);
          await assertSiblingLeafSchools(
            tx,
            tenantId,
            row.organization_id,
            row.destination_organization_id,
          );
        }

        const changed = await tx.internal_transfers.updateMany({
          where: {
            id: row.id,
            tenant_id: tenantId,
            organization_id: row.organization_id,
            destination_organization_id: row.destination_organization_id,
            state: rule.expectedState,
          },
          data: decisionColumns(side, actorId, dto, digest),
        });
        if (changed.count !== 1) throw transferStateConflict();
        await writeRecordAudit(tx, {
          tenantId,
          organizationId: school,
          actorId,
          action: `transfer.${side}_decision.${dto.decision}`,
          resourceType: 'internal_transfer',
          resourceId: row.id,
          changes: { side, decision: dto.decision, intent_id: dto.intent_id },
        });
        return rule.view(
          await loadTransfer(tx, tenantId, transferId, leafIds),
        );
      },
    ),
  );
}

/**
 * Tenant- and school-predicated read: the row must name one of the caller's
 * transfer leaf schools as source or destination. Absent, other-school and
 * other-tenant ids answer the same not-found.
 */
export async function loadTransfer(
  tx: RecordBoundaryDb,
  tenantId: string,
  transferId: string,
  leafSchoolIds: readonly string[],
): Promise<InternalTransferRow> {
  if (leafSchoolIds.length === 0) throw recordNotFound();
  const row = await tx.internal_transfers.findFirst({
    where: {
      id: transferId,
      tenant_id: tenantId,
      OR: [
        { organization_id: { in: [...leafSchoolIds] } },
        { destination_organization_id: { in: [...leafSchoolIds] } },
      ],
    },
  });
  if (!row) throw recordNotFound();
  return row as InternalTransferRow;
}
