import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  differencingBudgetAllows,
  type DirectoryFilters,
  type DirectoryPurpose,
} from '../common/graph-alumni-directory-mentorship-policy-helper';
import type { AlumniDmScope } from './alumni-dm-scope.service';
import { filterDigest } from './alumni-directory-mentorship.helper';

/**
 * Differencing budget: distinct filter combinations per principal per UTC day.
 * Body of AlumniDirectoryService.spendBudget; `signal` is the service's opaque counter.
 */
export async function spendDirectoryBudget(
  prisma: PrismaService,
  signal: (name: string) => void,
  scope: AlumniDmScope,
  purpose: DirectoryPurpose,
  filters: DirectoryFilters,
  at: Date,
): Promise<void> {
    const day = new Date(`${at.toISOString().slice(0, 10)}T00:00:00Z`);
    const where = {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      actor_id: scope.actorId,
      day,
    };
    const digest = filterDigest(purpose, filters);
    const seen = await prisma.alumni_directory_query_budgets.findFirst({
      where: { ...where, filter_digest: digest },
      select: { id: true },
    });
    if (seen) return;
    const used = await prisma.alumni_directory_query_budgets.count({ where });
    if (!differencingBudgetAllows(used, true)) {
      signal('directory_inference_denied');
      throw new DomainException(
        ErrorCode.ALUMNI_DIRECTORY_BUDGET_EXHAUSTED,
        'Too many distinct directory queries. Try again later.',
      );
    }
    await prisma.alumni_directory_query_budgets.createMany({
      data: [{ ...where, filter_digest: digest }],
      skipDuplicates: true,
    });
}
