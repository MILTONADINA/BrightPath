import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  IMPORT_AUDIT_ACTION_PREFIX,
  IMPORT_AUDIT_RESOURCE_TYPE,
} from './import-audit.constants';

export interface ImportOutcomeParams {
  tenantId: string;
  userId: string;
  importType: string;
  resourceId: string;
  changes: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}

/**
 * Writes one import outcome, idempotent on (tenant_id, resource_id) for
 * resource_type 'import' (unique index 20261106120000_import_audit_outcome_unique).
 * A retry hits the index, so the already-committed row is returned instead of
 * a second history entry.
 */
export async function writeImportOutcome(
  prisma: PrismaService,
  params: ImportOutcomeParams,
) {
  const data = {
    tenant_id: params.tenantId,
    user_id: params.userId,
    action: `${IMPORT_AUDIT_ACTION_PREFIX}${params.importType}`,
    resource_type: IMPORT_AUDIT_RESOURCE_TYPE,
    resource_id: params.resourceId,
    changes: params.changes as Prisma.InputJsonValue,
    ip_address: params.ipAddress,
    user_agent: params.userAgent,
    status: 'success',
  };
  try {
    return await prisma.audit_logs.create({ data });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const existing = await prisma.audit_logs.findFirst({
      where: {
        tenant_id: params.tenantId,
        resource_type: IMPORT_AUDIT_RESOURCE_TYPE,
        resource_id: params.resourceId,
        action: { startsWith: IMPORT_AUDIT_ACTION_PREFIX },
      },
    });
    if (!existing) throw error;
    return existing;
  }
}
