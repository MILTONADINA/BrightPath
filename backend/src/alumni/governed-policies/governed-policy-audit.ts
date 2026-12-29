/**
 * The write-only audit port of the policy lifecycle, over the canonical writer
 * AuditService itself uses. The list controllers import no AuditService: its
 * offset paging belongs to its own search, which these lists never call
 * (INV-VERIFY-202). For a write it does what AuditService.logAwait did: the
 * structured AUDIT line, the row, and no acknowledgement of a failed row.
 */
import { InternalServerErrorException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuditLogParams } from '../../audit/audit-log.types';
import {
  persistAuditWrite,
  type AuditDualWriteOptions,
} from '../../audit/integrity/audit-dual-write.helper';
import type { PrismaService } from '../../prisma/prisma.service';

export interface PolicyAuditWriter {
  /** Every policy write is mandatory: rejects when the row cannot be written. */
  logAwait(params: AuditLogParams, opts?: AuditDualWriteOptions): Promise<void>;
}

export const ALUMNI_POLICY_AUDIT = Symbol('ALUMNI_POLICY_AUDIT');

/** The context the replaced call logged under, so log queries keep matching. */
const logger = new Logger('AuditService');

export function canonicalPolicyAudit(prisma: PrismaService): PolicyAuditWriter {
  return {
    logAwait: async (params, opts = {}) => {
      logger.log(
        JSON.stringify({
          message: 'AUDIT',
          action: params.action,
          resource: params.resourceType,
          resourceId: params.resourceId,
          tenantId: params.tenantId,
          userId: params.userId,
        }),
      );
      try {
        await persistAuditWrite(prisma, params, opts);
      } catch (error) {
        // A serialization conflict belongs to the caller's transaction retry.
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034'
        )
          throw error;
        logger.error(`Audit log not persisted: ${(error as Error).message}`);
        throw new InternalServerErrorException(
          'Audit record could not be written',
        );
      }
    },
  };
}
