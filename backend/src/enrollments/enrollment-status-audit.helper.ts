import type { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import { applyActiveTransition } from './enrollment-status-guard';

/**
 * INV-VERIFY-068 / INV-SEC-010: an official enrolment-record change writes its
 * audit row on the transaction client, attributed to the acting user, so the
 * change and its audit commit or roll back together.
 */
export async function auditEnrollmentChange(
  audit: AuditService,
  tx: Prisma.TransactionClient,
  args: {
    tenantId: string;
    actorId: string | null;
    enrollmentId: string;
    action: 'UPDATE' | 'CREATE';
    changes: Record<string, unknown>;
  },
): Promise<void> {
  await audit.logAwait(
    {
      tenantId: args.tenantId,
      userId: args.actorId,
      action: args.action,
      resourceType: 'Enrollment',
      resourceId: args.enrollmentId,
      changes: args.changes,
    },
    { tx },
  );
}

/**
 * Status-change audit for withdraw/complete/PATCH on the transaction client.
 * `detail` adds the withdrawal's reason and effective day to the same row.
 */
export async function auditStatus(
  audit: AuditService,
  tx: Prisma.TransactionClient,
  tenantId: string,
  enrollmentId: string,
  status: string,
  actorId: string | null | undefined,
  detail: Record<string, unknown> = {},
): Promise<void> {
  await auditEnrollmentChange(audit, tx, {
    tenantId,
    actorId: actorId ?? null,
    enrollmentId,
    action: 'UPDATE',
    changes: { status, ...detail },
  });
}

/**
 * Active-state compare-and-set plus its status audit row, in one transaction.
 * Used by the PATCH status path, which previously transitioned with no audit.
 */
export function applyAuditedStatusTransition(
  prisma: PrismaService,
  audit: AuditService,
  args: {
    tenantId: string;
    actorId: string | null;
    id: string;
    status: string;
    data: Record<string, unknown>;
    /** Extra audited facts (FR-009 withdrawal: reason, effective day, policy, intent). */
    detail?: Record<string, unknown>;
  },
) {
  return prisma.$transaction(async (tx) => {
    const row = await applyActiveTransition(
      tx,
      args.tenantId,
      args.id,
      args.data,
    );
    await auditEnrollmentChange(audit, tx, {
      tenantId: args.tenantId,
      actorId: args.actorId,
      enrollmentId: args.id,
      action: 'UPDATE',
      changes: { status: args.status, ...(args.detail ?? {}) },
    });
    return row;
  });
}
