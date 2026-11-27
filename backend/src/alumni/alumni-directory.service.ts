import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  applyDisclosurePolicy,
  differencingBudgetAllows,
  type DirectoryAudience,
  type DirectoryFilters,
  type DirectoryPurpose,
} from '../common/graph-alumni-directory-mentorship-policy-helper';
import {
  ALUMNI_FIELD_GRANTS,
  type AlumniFieldGrantPort,
} from './alumni-field-grants.port';
import type { AlumniDmScope } from './alumni-dm-scope.service';
import {
  computeMatches,
  currentDisclosurePolicy,
  decodeDirectoryCursor,
  DIRECTORY_DEFAULT_PAGE,
  filterDigest,
  loadDirectoryCandidates,
  pageUnderPolicy,
  type DirectoryMatch,
} from './alumni-directory-mentorship.helper';

/** Release-1 directory callers are staff (LB-04); audience is server-derived. */
const STAFF_AUDIENCE: DirectoryAudience = 'STAFF';

/**
 * FR-001..FR-004. Search, count and lookup run the same pipeline: tenant+leaf
 * candidates -> live grants (re-read every call, no cache) -> grant-only filter
 * -> published-field projection -> one disclosure decision for rows and count.
 */
@Injectable()
export class AlumniDirectoryService {
  private readonly logger = new Logger('AlumniDirectory');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(ALUMNI_FIELD_GRANTS) private readonly grants: AlumniFieldGrantPort,
  ) {}

  async search(
    scope: AlumniDmScope,
    purpose: DirectoryPurpose,
    filters: DirectoryFilters,
    limit = DIRECTORY_DEFAULT_PAGE,
    after?: string,
  ) {
    const at = new Date();
    await this.spendBudget(scope, purpose, filters, at);
    const { matches, overLimit } = await this.matches(scope, purpose, filters, at);
    const policy = overLimit ? null : await currentDisclosurePolicy(this.prisma, scope, at);
    const page = pageUnderPolicy(matches, policy, limit, decodeDirectoryCursor(after));
    if (!page.disclosed) this.signal('directory_inference_denied');
    return page;
  }

  async count(
    scope: AlumniDmScope,
    purpose: DirectoryPurpose,
    filters: DirectoryFilters,
  ) {
    const at = new Date();
    await this.spendBudget(scope, purpose, filters, at);
    const { matches, overLimit } = await this.matches(scope, purpose, filters, at);
    const policy = overLimit ? null : await currentDisclosurePolicy(this.prisma, scope, at);
    const decision = applyDisclosurePolicy(matches.length, policy);
    if (!decision.disclosed) this.signal('directory_inference_denied');
    return decision;
  }

  /** Hidden, unpublished, out-of-scope and absent all answer the same 404. */
  async lookup(scope: AlumniDmScope, profileId: string, purpose: DirectoryPurpose) {
    const at = new Date();
    const { values } = await loadDirectoryCandidates(this.prisma, scope, profileId);
    const records = await this.grants.discoveryRecords(
      scope.tenantId,
      scope.organizationId,
      [...values.keys()],
      at,
    );
    const [hit] = computeMatches(values, records, STAFF_AUDIENCE, purpose, {}, at);
    if (!hit) {
      this.signal('field_disclosure_denied');
      throw new DomainException(
        ErrorCode.ALUMNI_DIRECTORY_NOT_FOUND,
        'Directory entry not found.',
      );
    }
    return hit;
  }

  /** OWNER-EXPORT-001: exports are off; the registered disabled response. */
  export(): never {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not enabled for this release.',
    );
  }

  private async matches(
    scope: AlumniDmScope,
    purpose: DirectoryPurpose,
    filters: DirectoryFilters,
    at: Date,
  ): Promise<{ matches: DirectoryMatch[]; overLimit: boolean }> {
    const { values, overLimit } = await loadDirectoryCandidates(this.prisma, scope);
    const records = await this.grants.discoveryRecords(
      scope.tenantId,
      scope.organizationId,
      [...values.keys()],
      at,
    );
    return {
      matches: computeMatches(values, records, STAFF_AUDIENCE, purpose, filters, at),
      overLimit,
    };
  }

  /** Differencing budget: distinct filter combinations per principal per UTC day. */
  private async spendBudget(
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
    const seen = await this.prisma.alumni_directory_query_budgets.findFirst({
      where: { ...where, filter_digest: digest },
      select: { id: true },
    });
    if (seen) return;
    const used = await this.prisma.alumni_directory_query_budgets.count({ where });
    if (!differencingBudgetAllows(used, true)) {
      this.signal('directory_inference_denied');
      throw new DomainException(
        ErrorCode.ALUMNI_DIRECTORY_BUDGET_EXHAUSTED,
        'Too many distinct directory queries. Try again later.',
      );
    }
    await this.prisma.alumni_directory_query_budgets.createMany({
      data: [{ ...where, filter_digest: digest }],
      skipDuplicates: true,
    });
  }

  /** Opaque counter only: no alumnus identity, filter value or tenant in the label. */
  private signal(name: string): void {
    this.logger.log({ signal: name });
  }
}
