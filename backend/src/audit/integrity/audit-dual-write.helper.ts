import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { AuditLogParams, AuditWriteOptions } from '../audit-log.types';
import { appendAuditFact } from './audit-fact-writer.helper';
import type { AuditFactInput } from './audit-fact.types';

/**
 * AuditService.logAwait options extended for the expand/contract migration
 * (feature 15 rollout step 2: dual-write audit facts in the business
 * transaction while legacy audit_logs stays readable). Supplying `fact` makes
 * the write mandatory: the legacy row and the chained fact commit or fail
 * together, inside the caller's `tx` when given.
 */
export interface AuditDualWriteOptions extends AuditWriteOptions {
  fact?: AuditFactInput;
}

type LegacyWriter = Pick<Prisma.TransactionClient, 'audit_logs'>;

function legacyRow(params: AuditLogParams) {
  return {
    tenant_id: params.tenantId,
    user_id: params.userId,
    action: params.action,
    resource_type: params.resourceType,
    resource_id: params.resourceId,
    school_id: params.schoolId,
    changes: (params.changes ?? {}) as Prisma.InputJsonValue,
    ip_address: params.ipAddress,
    user_agent: params.userAgent,
    status: 'success',
  };
}

/**
 * The legacy row on the caller's transaction, for a writer that must not import
 * AuditService (its search code pages by offset and a list read may not reach it).
 * A failed write throws, so the row and the mutation commit or fail together.
 */
export async function writeAuditRow(
  writer: LegacyWriter,
  params: AuditLogParams,
): Promise<void> {
  await writer.audit_logs.create({ data: legacyRow(params) });
}

/**
 * Persist the legacy audit_logs row, plus the chained audit fact when
 * `opts.fact` is set. A fact for a different tenant than the legacy row is
 * refused: one write never spans two tenant chains.
 */
export async function persistAuditWrite(
  prisma: Pick<PrismaService, 'audit_logs' | '$transaction'>,
  params: AuditLogParams,
  opts: AuditDualWriteOptions,
): Promise<void> {
  const fact = opts.fact;
  if (!fact) {
    const writer: LegacyWriter = opts.tx ?? prisma;
    await writer.audit_logs.create({ data: legacyRow(params) });
    return;
  }
  if (fact.tenantId !== params.tenantId) {
    throw new Error('Audit fact tenant differs from the audit log tenant');
  }
  const both = async (tx: Prisma.TransactionClient) => {
    await tx.audit_logs.create({ data: legacyRow(params) });
    await appendAuditFact(tx, fact);
  };
  if (opts.tx) {
    await both(opts.tx);
    return;
  }
  await prisma.$transaction(both);
}
