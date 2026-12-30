import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { readPublishedOfferings } from './university-catalogue-reads.helper';
import {
  browsePublishedOfferings,
  type BrowseRefusal,
} from '../academic/tertiary-registration.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { BrowseOfferingsQueryDto } from './dto/tertiary-offering-browse.dto';
import { TertiaryCapabilityGrants } from './university-capability-grants';
import {
  membershipActive,
  resolveLearnerAccess,
} from './university-learner-access.helper';
import { publishedVersion } from './registration-policies/policy-read.helper';

export interface OfferingBrowseResult {
  state: 'rows' | 'empty';
  rows: Array<{
    offering_id: string;
    category: string;
    capacity: 'available' | 'full';
    eligibility: 'advisory';
  }>;
  count: number;
  next_cursor?: string;
  as_of: string;
  policy_version: number;
}

const BROWSE_REFUSALS: Record<BrowseRefusal, () => Error> = {
  membership_revoked: () =>
    new ForbiddenException({
      code: 'BROWSE_MEMBERSHIP_REVOKED',
      message: 'The learner has no active membership in this programme',
    }),
  cursor_restart: () =>
    new ConflictException({
      code: 'BROWSE_CURSOR_RESTART',
      message: 'The query changed; restart from the first page',
    }),
  limit_exceeded: () =>
    new UnprocessableEntityException({ code: 'BROWSE_LIMIT_EXCEEDED' }),
  category_not_selectable: () =>
    new UnprocessableEntityException({
      code: 'BROWSE_CATEGORY_NOT_SELECTABLE',
      message: 'A category is not selectable under the programme policy',
    }),
};

/**
 * UniversityOfferingBrowseService — FR-022 / BP-TERTIARY-OFFERING-BROWSE-001.
 * Read-only: only published offerings of the learner's exact school, programme
 * and period are read, so hidden offerings affect neither rows nor counts.
 * Capacity and eligibility are advisory labels; nothing is reserved.
 */
@Injectable()
export class UniversityOfferingBrowseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
  ) {}

  async browse(
    context: UniversityAuthorizationContext,
    query: BrowseOfferingsQueryDto,
  ): Promise<OfferingBrowseResult> {
    const tx = this.prisma;
    const access = await resolveLearnerAccess(
      tx,
      this.grants,
      context,
      query,
      'TERTIARY_BROWSE_DELEGATE',
      'BROWSE_DELEGATE_AUTHORITY_REFUSED',
    );
    const leaf = {
      tenant_id: context.tenantId,
      organization_id: query.organization_id,
    };
    const today = await startOfTenantLocalDay(tx, context.tenantId);
    const version = await publishedVersion(
      tx,
      leaf,
      'browse',
      today,
      query.programme_key,
    );
    const [period, policy, active] = await Promise.all([
      tx.tertiary_academic_period_versions.findFirst({
        where: { ...leaf, period_key: query.period_key },
        select: { version: true },
      }),
      tx.tertiary_browse_policies.findFirst({
        where: { ...leaf, programme_key: query.programme_key, version },
      }),
      membershipActive(tx, leaf, access.learnerId, query.programme_key),
    ]);
    if (!period) {
      throw new UnprocessableEntityException({
        code: 'BROWSE_PERIOD_UNKNOWN',
        message: 'The academic period is not defined in this school',
      });
    }
    if (!policy) {
      throw new UnprocessableEntityException({
        code: 'BROWSE_POLICY_UNCONFIGURED',
        message: 'No browse policy is configured for this programme',
      });
    }
    const published = await readPublishedOfferings(
      tx,
      leaf,
      query.programme_key,
      query.period_key,
    );
    const held = await tx.tertiary_course_reservations.groupBy({
      by: ['offering_id'],
      where: {
        tenant_id: context.tenantId,
        offering_id: { in: published.map((p) => p.offering_id) },
        outcome: 'reserved',
      },
      _count: { _all: true },
    });
    const heldBy = new Map(held.map((h) => [h.offering_id, h._count._all]));
    const categories = [...new Set(query.categories ?? [])].sort();
    const queryHash = createHash('sha256')
      .update(
        JSON.stringify([
          query.organization_id,
          access.learnerId,
          query.programme_key,
          query.period_key,
          categories,
        ]),
      )
      .digest('hex')
      .slice(0, 16);
    const verdict = browsePublishedOfferings({
      offerings: published.map((p) => ({
        id: p.offering_id,
        schoolId: p.organization_id,
        programmeId: p.programme_key,
        periodId: p.period_key,
        published: true,
        category: p.category,
        seatsRemaining: p.effective_capacity - (heldBy.get(p.offering_id) ?? 0),
        startsAt: p.slot_starts_at?.toISOString() ?? '',
        endsAt: p.slot_ends_at?.toISOString() ?? '',
      })),
      learner: {
        id: access.learnerId,
        schoolId: query.organization_id,
        programmeId: query.programme_key,
        periodId: query.period_key,
        membershipActive: active,
      },
      policyCategories: policy.categories,
      query: {
        categories,
        limit: query.limit ?? 20,
        cursor: query.cursor,
        queryHash,
      },
    });
    if (verdict.status === 'refused') throw BROWSE_REFUSALS[verdict.reason]();
    const categoryOf = new Map(
      published.map((p) => [p.offering_id, p.category]),
    );
    return {
      state: verdict.state,
      rows: verdict.rows.map((r) => ({
        offering_id: r.id,
        category: categoryOf.get(r.id) as string,
        capacity: r.capacity,
        eligibility: r.eligibility,
      })),
      count: verdict.count,
      next_cursor: verdict.nextCursor,
      as_of: new Date().toISOString(),
      policy_version: policy.version,
    };
  }
}
