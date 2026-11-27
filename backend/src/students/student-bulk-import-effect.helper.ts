import type { Prisma } from '@prisma/client';
import { DurableEffectReconciliationRequired } from '../common/durable-effect-reconciliation.error';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';

const BULK_IMPORT_MIGRATION = PENDING_MIGRATION.DURABLE_BULK_IMPORT_JOBS;

export interface StudentBulkImportEffectIdentity {
  tenantId: string;
  organizationId: string;
  jobId: string;
  rowIndex: number;
  sourceRow: number;
  intentFingerprint: string;
}

/** A bulk-import effect may only be claimed inside the actor's tenant and school. */
export function assertBulkImportEffectScope(
  effect: StudentBulkImportEffectIdentity | undefined,
  tenantId: string,
  organizationId: string,
): void {
  if (
    effect &&
    (effect.tenantId !== tenantId || effect.organizationId !== organizationId)
  ) {
    throw new DomainException(
      ErrorCode.AUTH_TENANT_MISMATCH,
      'Bulk import effect scope does not match the authenticated actor',
    );
  }
}

export async function reconcileStudentBulkImportEffect(
  tx: Prisma.TransactionClient,
  identity: StudentBulkImportEffectIdentity,
) {
  const receipt = await requireAppliedSchema(
    'Student bulk-import effect receipts',
    BULK_IMPORT_MIGRATION,
    () =>
      tx.bulk_import_row_effects.findUnique({
        where: {
          tenant_id_job_id_row_index: {
            tenant_id: identity.tenantId,
            job_id: identity.jobId,
            row_index: identity.rowIndex,
          },
        },
      }),
  );
  if (!receipt) return null;
  const exact =
    receipt.organization_id === identity.organizationId &&
    receipt.source_row === identity.sourceRow &&
    receipt.entity_type === 'students' &&
    receipt.intent_fingerprint === identity.intentFingerprint;
  if (!exact) {
    throw new DurableEffectReconciliationRequired(
      'Bulk import row identity belongs to different student intent',
    );
  }
  const student = await tx.students.findFirst({
    where: {
      id: receipt.effect_id,
      tenant_id: identity.tenantId,
      organization_id: identity.organizationId,
    },
  });
  if (!student) {
    throw new DurableEffectReconciliationRequired(
      'Bulk import effect receipt requires operator reconciliation',
    );
  }
  return student;
}

export async function claimStudentBulkImportEffect(
  tx: Prisma.TransactionClient,
  identity: StudentBulkImportEffectIdentity,
  effectId: string,
): Promise<void> {
  await requireAppliedSchema(
    'Student bulk-import effect receipts',
    BULK_IMPORT_MIGRATION,
    () =>
      tx.bulk_import_row_effects.create({
        data: {
          tenant_id: identity.tenantId,
          organization_id: identity.organizationId,
          job_id: identity.jobId,
          row_index: identity.rowIndex,
          source_row: identity.sourceRow,
          entity_type: 'students',
          intent_fingerprint: identity.intentFingerprint,
          effect_id: effectId,
        },
      }),
  );
}
