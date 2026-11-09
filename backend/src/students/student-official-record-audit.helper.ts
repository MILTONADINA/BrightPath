import type { Prisma } from '@prisma/client';

/**
 * INV-TRUTH-036 — a mutation of an official student record writes its audit
 * row inside the same transaction as the mutation, so a failed audit insert
 * rolls the mutation back instead of leaving it unaudited.
 *
 * `changes` carries field names and status values only, never the personal
 * values written, so the audit trail does not copy PII into a second store.
 */
export async function auditStudentRecordMutation(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  params: {
    tenantId: string;
    actorUserId: string | null;
    studentId: string;
    schoolId?: string | null;
    action: 'UPDATE' | 'DELETE';
    changes: Record<string, unknown>;
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: params.tenantId,
      user_id: params.actorUserId,
      action: params.action,
      resource_type: 'Student',
      resource_id: params.studentId,
      school_id: params.schoolId ?? undefined,
      changes: params.changes as Prisma.InputJsonValue,
      status: 'success',
    },
  });
}
