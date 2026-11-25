import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { logGradeMutation } from './grade-audit.helper';

const verifyData = (userId: string) => ({
  verified_by: userId,
  verified_at: new Date(),
  updated_at: new Date(),
});

/**
 * Compare-and-set publish of a single grade. A grade is verified ONCE: the
 * verified_at:null WHERE means a re-publish of an already-verified grade is an
 * idempotent no-op that leaves the original verifier/timestamp intact
 * (provenance is immutable, matching update()/remove()). Only the FIRST publish
 * audits. Existence + the returned row are the caller's responsibility.
 */
export async function publishGradeCas(
  prisma: PrismaService,
  audit: AuditService,
  id: string,
  tenantId: string,
  userId: string,
  /** FR-016: caller's school scope, applied to the grade row itself. */
  scope: Prisma.gradesWhereInput = {},
): Promise<void> {
  const res = await prisma.grades.updateMany({
    where: {
      id,
      tenant_id: tenantId,
      ...scope,
      deleted_at: null,
      verified_at: null,
    },
    data: verifyData(userId),
  });
  if (res.count > 0) {
    logGradeMutation(audit, tenantId, userId, 'UPDATE', id, {
      operation: 'publish',
    });
  }
}

/**
 * Bulk publish. verified_at:null in the WHERE so an already-verified grade in
 * the batch is skipped, not re-stamped — provenance immutability, parity with
 * publishGradeCas. The publish audit is written only after the CAS returns with
 * rows changed (INV-CONC-044): a throw or a zero-row CAS records nothing.
 */
export async function publishGradesBulkCas(
  prisma: PrismaService,
  audit: AuditService,
  ids: string[],
  tenantId: string,
  userId: string,
  /** FR-016: caller's school scope, applied to every grade row in the batch. */
  scope: Prisma.gradesWhereInput = {},
) {
  const res = await prisma.grades.updateMany({
    where: {
      id: { in: ids },
      tenant_id: tenantId,
      ...scope,
      deleted_at: null,
      verified_at: null,
    },
    data: verifyData(userId),
  });
  if (res.count > 0) {
    logGradeMutation(audit, tenantId, userId, 'UPDATE', 'bulk', {
      operation: 'publish',
      gradeIds: ids,
    });
  }
  return res;
}
