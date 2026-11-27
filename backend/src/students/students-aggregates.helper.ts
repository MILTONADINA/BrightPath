import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { tenantLocalMonthInstantBounds } from '../common/tenant-timezone.util';

type AggregateClient = Pick<PrismaService, 'students' | 'tenants'>;

/** The caller's tenant, or the canonical TENANT_NOT_FOUND. */
export async function requireProfileTenantId(
  prisma: Pick<PrismaService, 'profiles'>,
  userId: string,
): Promise<string> {
  const user = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!user?.tenant_id)
    throw new DomainException(
      ErrorCode.TENANT_NOT_FOUND,
      'User tenant not found',
    );
  return user.tenant_id;
}

/**
 * INV-TENANCY-013: `readScope` (`studentListScopeWhere`) is part of every
 * count, so a teacher's totals cover only the students they teach.
 */
export async function studentStats(
  prisma: AggregateClient,
  tenantId: string,
  readScope: Prisma.studentsWhereInput,
) {
  const { periodStart } = await tenantLocalMonthInstantBounds(prisma, tenantId);
  const base: Prisma.studentsWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
    ...readScope,
  };
  const [total, active, suspended, newThisMonth] = await Promise.all([
    prisma.students.count({ where: base }),
    prisma.students.count({ where: { ...base, current_status: 'active' } }),
    prisma.students.count({ where: { ...base, current_status: 'suspended' } }),
    prisma.students.count({
      where: { ...base, created_at: { gte: periodStart } },
    }),
  ]);
  return {
    total,
    active,
    suspended,
    newThisMonth,
    inactive: total - active - suspended,
  };
}

export async function studentCount(
  prisma: Pick<PrismaService, 'students'>,
  tenantId: string,
  readScope: Prisma.studentsWhereInput,
  enrollmentStatus?: string,
) {
  const count = await prisma.students.count({
    where: {
      tenant_id: tenantId,
      deleted_at: null,
      ...readScope,
      ...(enrollmentStatus ? { current_status: enrollmentStatus } : {}),
    },
  });
  return { count };
}
