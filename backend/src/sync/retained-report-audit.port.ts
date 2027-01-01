import type { Prisma } from '@prisma/client';

/** The one audit write the retained report read needs; bound to AuditService. */
export abstract class RetainedReportAudit {
  abstract logAwait(
    params: {
      tenantId: string;
      schoolId: string;
      userId: string;
      action: 'READ' | 'CREATE';
      resourceType: string;
      resourceId: string;
    },
    opts: { tx: Prisma.TransactionClient },
  ): Promise<void>;
}
