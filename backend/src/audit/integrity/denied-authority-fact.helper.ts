import { HttpException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import { appendAuditFact } from './audit-fact-writer.helper';

const DENIALS: Record<string, string> = {
  SECURITY_LIFECYCLE_AUTHORITY_REQUIRED: 'appointment_required',
  SECURITY_LIFECYCLE_SELF_DECISION: 'self_decision',
  SECURITY_ROUND_APPROVER_REQUIRED: 'approver_required',
  OPERATION_EVIDENCE_COLLECTOR_REQUIRED: 'collector_required',
  SECURITY_LIFECYCLE_APPOINTEE_NOT_NAMED: 'appointee_not_named',
  SECURITY_ROUND_APPROVER_NOT_NAMED: 'approver_not_named',
  OPERATION_EVIDENCE_COLLECTOR_NOT_NAMED: 'collector_not_named',
};

function denialReason(error: unknown): string | undefined {
  if (!(error instanceof HttpException)) return undefined;
  const body = error.getResponse();
  if (typeof body !== 'object' || !('code' in body)) return undefined;
  return DENIALS[String(body.code)];
}

/** Keeps a denied audit fact for a refused authority: who, which school and
 * which operation, never the target or the command. It runs after the refused
 * transaction has rolled back, then rethrows the refusal unchanged.
 */
export async function auditRefusedAuthority<T>(
  prisma: PrismaService,
  actor: { tenantId: string; schoolId: string; userId: string },
  operation: string,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    const reason = denialReason(error);
    if (reason)
      await prisma.$transaction((tx) =>
        appendAuditFact(tx, {
          tenantId: actor.tenantId,
          organizationId: actor.schoolId,
          principalType: 'USER',
          principalId: actor.userId,
          factClass: operation.endsWith('.read') ? 'READ' : 'MUTATION',
          catalogueOperationId: operation,
          decision: 'DENIED',
          reasonCategory: reason,
        }),
      );
    throw error;
  }
}
