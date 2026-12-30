// BP-ATTENDANCE-PROJECTION-001 (FR-014, US-31.3): a projection binds one
// coherent policy version. The counts are read inside one RepeatableRead
// transaction together with the policy in force for the school, and the
// published policy is read again before and after that snapshot. If any of the
// three differ, the policy changed while the projection was calculated and the
// read returns a typed conflict instead of figures under a mixed version set.
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { AttendancePolicyVersionRef } from './attendance-projection-labels.helper';

type PolicyReader = Pick<
  Prisma.TransactionClient,
  'attendance_policy_versions'
>;

/** The published policy of exactly this tenant AND school, or null. */
export async function readPublishedPolicyRef(
  db: PolicyReader,
  tenantId: string,
  organizationId: string,
): Promise<AttendancePolicyVersionRef | null> {
  const row = await db.attendance_policy_versions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'published',
    },
    select: { id: true, version_no: true },
    orderBy: { version_no: 'desc' },
  });
  return row ? { id: row.id, versionNo: row.version_no } : null;
}

function samePolicy(
  a: AttendancePolicyVersionRef | null,
  b: AttendancePolicyVersionRef | null,
): boolean {
  return (
    (a?.id ?? null) === (b?.id ?? null) &&
    (a?.versionNo ?? null) === (b?.versionNo ?? null)
  );
}

export function attendancePolicyChanged(): DomainException {
  return new DomainException(
    ErrorCode.ATTENDANCE_PROJECTION_POLICY_CHANGED,
    'The attendance policy changed while the projection was calculated; retry',
  );
}

export interface PolicyBoundRead<T> {
  policy: AttendancePolicyVersionRef | null;
  result: T;
}

const REPEATABLE_READ = {
  isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
} as const;

/**
 * Run `work` in one RepeatableRead snapshot with the school's policy. With no
 * single school (`organizationId` null) no policy can bind the read, so the
 * counts are still one snapshot but `policy` is null.
 */
export async function withPolicyBoundRead<T>(
  prisma: Pick<PrismaService, '$transaction' | 'attendance_policy_versions'>,
  tenantId: string,
  organizationId: string | null,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<PolicyBoundRead<T>> {
  if (!organizationId) {
    const result = await prisma.$transaction(work, REPEATABLE_READ);
    return { policy: null, result };
  }
  const before = await readPublishedPolicyRef(prisma, tenantId, organizationId);
  const read = await prisma.$transaction(async (tx) => {
    const inSnapshot = await readPublishedPolicyRef(
      tx,
      tenantId,
      organizationId,
    );
    const result = await work(tx);
    return { inSnapshot, result };
  }, REPEATABLE_READ);
  const after = await readPublishedPolicyRef(prisma, tenantId, organizationId);
  if (
    !samePolicy(before, read.inSnapshot) ||
    !samePolicy(read.inSnapshot, after)
  ) {
    throw attendancePolicyChanged();
  }
  return { policy: read.inSnapshot, result: read.result };
}
