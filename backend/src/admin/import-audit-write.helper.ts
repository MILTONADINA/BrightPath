import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  IMPORT_AUDIT_ACTION_PREFIX,
  IMPORT_AUDIT_RESOURCE_TYPE,
} from './import-history-page.helper';

/**
 * Insert the import outcome row once per (tenant, job). Unique index
 * uq_audit_logs_import_job turns a retry or double-click into P2002, and the
 * row already recorded is returned instead of a duplicate. The insert carries
 * `tenant_id` and the recovery read is tenant-predicated.
 */
export async function createImportAuditOnce(
  prisma: PrismaService,
  data: Prisma.audit_logsUncheckedCreateInput & {
    tenant_id: string;
    resource_id: string;
  },
) {
  try {
    return await prisma.audit_logs.create({ data });
  } catch (error) {
    if (
      !(error instanceof Prisma.PrismaClientKnownRequestError) ||
      error.code !== 'P2002'
    ) {
      throw error;
    }
    const existing = await prisma.audit_logs.findFirst({
      where: {
        tenant_id: data.tenant_id,
        resource_type: IMPORT_AUDIT_RESOURCE_TYPE,
        resource_id: data.resource_id,
        action: { startsWith: IMPORT_AUDIT_ACTION_PREFIX },
      },
    });
    if (!existing) throw error;
    return existing;
  }
}
