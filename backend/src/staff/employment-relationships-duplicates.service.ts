import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { attributeMatchOutcome } from '../common/graph-employment-relationships-policy-helper';
import { staffNames } from './employment-staff-names.helper';
import { employmentNotFound } from './employment-relationships.helper';
import {
  duplicatePairs,
  scanLeafStaff,
} from './employment-relationships-duplicates.helper';
import {
  EMPLOYMENT_MATCH_CLASSES,
  type EmploymentRelationshipsDuplicateSignalsQueryDto,
  type EmploymentRelationshipsLinkageListQueryDto,
} from './dto/employment-relationships.dto';

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

export {
  DUPLICATE_PAIR_MAX,
  DUPLICATE_SCAN_MAX,
  duplicatePairs,
  type ScannedStaff,
} from './employment-relationships-duplicates.helper';

/**
 * US-17.4 / FR-015 (BP-EMPLOYMENT-IDENTITY-LINK-001) reviewer reads. Matching
 * email, name, phone or national id yields a possible-duplicate SIGNAL only:
 * this service has no write path, so it creates no merge, account, payee,
 * bank destination or hr_linkages row. Signals carry two opaque staff ids and
 * the matching class names, never the values. Every query predicates tenant_id
 * and the caller's school scope (service_role bypasses RLS).
 */
@Injectable()
export class EmploymentRelationshipsDuplicatesService {
  constructor(private readonly prisma: PrismaService) {}

  async possibleDuplicates(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: EmploymentRelationshipsDuplicateSignalsQueryDto,
  ) {
    if (!scopeCoversOrganization(scope, query.organization_id))
      throw employmentNotFound();
    const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
    const scan = await scanLeafStaff(
      this.prisma,
      tenantId,
      scope,
      query.organization_id,
    );
    const { pairs, truncated } = duplicatePairs(scan.rows);
    const signals = [...pairs.entries()]
      .filter(
        ([key, classes]) =>
          (!query.cursor || key > query.cursor) &&
          attributeMatchOutcome([...classes]).possibleDuplicate,
      )
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    const page = signals.slice(0, limit);
    const hasMore = signals.length > limit;
    const name = await staffNames(
      this.prisma,
      tenantId,
      query.organization_id,
      page.flatMap(([key]) => key.split(':')),
    );
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: page.map(([key, classes]) => {
        const [left, right] = key.split(':');
        return {
          left_staff_id: left,
          right_staff_id: right,
          left_name: name(left),
          right_name: name(right),
          matching_classes: EMPLOYMENT_MATCH_CLASSES.filter((c) =>
            classes.has(c),
          ),
        };
      }),
      meta: {
        limit,
        hasMore,
        nextCursor: hasMore ? page[page.length - 1][0] : null,
        truncated: scan.truncated || truncated,
      },
    };
  }

  /** Recorded links of one school; every stored row is verified (own proof, distinct verifier). */
  async listLinkages(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: EmploymentRelationshipsLinkageListQueryDto,
  ) {
    if (!scopeCoversOrganization(scope, query.organization_id))
      throw employmentNotFound();
    const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
    if (query.state === 'pending') {
      return {
        pagination: 'LIVE_KEYSET' as const,
        data: [],
        meta: { limit, hasMore: false, nextCursor: null },
      };
    }
    const rows = await this.prisma.hr_linkages.findMany({
      where: {
        tenant_id: tenantId,
        AND: [
          { organization_id: query.organization_id },
          requiredOrganizationRecordScopeWhere(scope),
        ],
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      select: {
        id: true,
        kind: true,
        scope_kind: true,
        left_ref: true,
        right_ref: true,
        created_at: true,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);
    // Only staff ends have a name here; an account or employment end has none.
    const name = await staffNames(
      this.prisma,
      tenantId,
      query.organization_id,
      page.flatMap((r) => [r.left_ref, r.right_ref]),
    );
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: page.map((r) => ({
        left_name: name(r.left_ref),
        right_name: name(r.right_ref),
        id: r.id,
        kind: r.kind,
        scope_kind: r.scope_kind,
        left_ref: r.left_ref,
        right_ref: r.right_ref,
        state: 'verified' as const,
        created_at: r.created_at ? r.created_at.toISOString() : null,
      })),
      meta: {
        limit,
        hasMore,
        nextCursor: hasMore ? page[page.length - 1].id : null,
      },
    };
  }
}
