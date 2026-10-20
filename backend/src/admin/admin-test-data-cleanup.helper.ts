import {
  ForbiddenException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';

const logger = new Logger('AdminTestDataCleanup');

/** Env-gated, tenant-wide HARD delete of dev/test transactional data. */
export async function cleanupTenantTestData(
  prisma: PrismaService,
  tenantId: string | undefined,
  scope: ActorOrganizationScope | undefined,
) {
  const env = process.env.NODE_ENV;
  if (env !== 'development' && env !== 'test') {
    // SG-29/BDB-12: env-gate refusal must be a 403, not 200+success:false.
    throw new ForbiddenException(
      'Test data cleanup is only available in development and test environments',
    );
  }
  // Refuse an empty tenant so a misconfigured token can't issue a destructive
  // delete scoped to `tenant_id: ''`.
  if (!tenantId) {
    throw new ForbiddenException('No tenant context for test data cleanup');
  }
  // INV-TENANCY-002: the purge spans every school of the tenant, so only a
  // tenant-wide role row may issue it; a school-A admin row must not.
  assertTenantWideOrganizationScope(
    scope,
    'Tenant-wide authority is required for test data cleanup',
  );
  try {
    // Reverse dependency order. Intentional HARD delete (not BDB-3 soft
    // delete): tombstones must not survive this env-gated purge. Every write
    // carries the tenant predicate itself.
    await prisma.$transaction([
      prisma.grades.deleteMany({ where: { tenant_id: tenantId } }),
      prisma.attendance_entries.deleteMany({ where: { tenant_id: tenantId } }),
      prisma.invoices.deleteMany({ where: { tenant_id: tenantId } }),
    ]);
    return { success: true, message: 'Test data cleaned up' };
  } catch (error) {
    // SG-29/BDB-12: log detail server-side; never leak String(error).
    logger.error(
      'cleanupTestData failed',
      error instanceof Error ? error.message : error,
    );
    throw new InternalServerErrorException('Test data cleanup failed');
  }
}
