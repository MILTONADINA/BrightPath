import { Injectable } from '@nestjs/common';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import type { CohortProfileCapability } from '../common/capabilities/cohort-profiles.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  COHORT_PROFILES_FEATURE,
  COHORT_PROFILES_MIGRATION,
} from './cohort-profiles-schema';
import type {
  CohortProfilesProfileChoicesQueryDto,
  CohortProfilesSchoolChoicesQueryDto,
} from './dto/cohort-profiles-choices.dto';
import { findActiveCohortKey } from './release-control-read.helper';
import { releaseEnvironment } from './release-environment';

const DEFAULT_PAGE = 25;

/**
 * Feature 08 FR-013: what the operator screens choose from. Each list is
 * admitted by the screen's own roster capability and live stored grant.
 */
@Injectable()
export class OperatorChoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sources: AuthoritySourceResolver,
  ) {}

  /** Every live school of the platform: cross-tenant, id, name and cohort only. */
  async schools(actorId: string, query: CohortProfilesSchoolChoicesQueryDto) {
    await this.require(actorId, ['profile.claims.read']);
    const take = query.limit ?? DEFAULT_PAGE;
    return this.applied(async () => {
      const rows = await this.prisma.tenants.findMany({
        where: {
          AND: [
            { OR: [{ is_active: true }, { is_active: null }] },
            query.search
              ? { name: { contains: query.search, mode: 'insensitive' } }
              : {},
          ],
        },
        select: { id: true, name: true },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        take: take + 1,
        ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      });
      const page = rows.slice(0, take);
      const items = await Promise.all(
        page.map(async (row) => ({
          id: row.id,
          name: row.name,
          cohort_key: await findActiveCohortKey(this.prisma, row.id),
        })),
      );
      return {
        items,
        next_cursor: rows.length > take ? page[page.length - 1].id : null,
      };
    });
  }

  /** Names and versions of the admitted release profiles of this environment. */
  async profiles(actorId: string, query: CohortProfilesProfileChoicesQueryDto) {
    await this.require(actorId, [
      'profile.claims.check',
      'profile.budget.record',
    ]);
    const take = query.limit ?? DEFAULT_PAGE;
    const skip = query.offset ?? 0;
    return this.applied(async () => {
      const rows = await this.prisma.release_manifests.findMany({
        where: { environment: releaseEnvironment() },
        select: { profile_key: true, profile_version: true },
        distinct: ['profile_key', 'profile_version'],
        orderBy: [{ profile_key: 'asc' }, { profile_version: 'desc' }],
        skip,
        take: take + 1,
      });
      return {
        items: rows.slice(0, take),
        next_offset: rows.length > take ? skip + take : null,
      };
    });
  }

  private async require(
    actorId: string,
    any: readonly CohortProfileCapability[],
  ): Promise<void> {
    for (const capability of any) {
      if (await this.sources.holdsAsOperator(actorId, capability)) return;
    }
    throw new DomainException(
      ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
      'This operation is not granted to the caller.',
    );
  }

  private applied<T>(run: () => Promise<T>): Promise<T> {
    return requireAppliedSchema(
      COHORT_PROFILES_FEATURE,
      COHORT_PROFILES_MIGRATION,
      run,
    );
  }
}
