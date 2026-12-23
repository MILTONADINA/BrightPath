/**
 * The write-only audit port of the policy lifecycle, over the canonical writer
 * AuditService itself uses. The list controllers import no AuditService: its
 * offset paging belongs to its own search, which these lists never call
 * (INV-VERIFY-202).
 */
import type { AuditLogParams } from '../../audit/audit-log.types';
import {
  persistAuditWrite,
  type AuditDualWriteOptions,
} from '../../audit/integrity/audit-dual-write.helper';
import type { PrismaService } from '../../prisma/prisma.service';

export interface PolicyAuditWriter {
  /** Rejects when the row cannot be written; nothing is swallowed. */
  logAwait(params: AuditLogParams, opts?: AuditDualWriteOptions): Promise<void>;
}

export const ALUMNI_POLICY_AUDIT = Symbol('ALUMNI_POLICY_AUDIT');

export function canonicalPolicyAudit(prisma: PrismaService): PolicyAuditWriter {
  return {
    logAwait: (params, opts = {}) => persistAuditWrite(prisma, params, opts),
  };
}
