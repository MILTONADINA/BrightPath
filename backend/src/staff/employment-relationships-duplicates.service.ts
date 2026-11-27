import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { attributeMatchOutcome } from '../common/graph-employment-relationships-policy-helper';
import { employmentNotFound } from './employment-relationships.helper';
import { staffTenantRelationWhere } from './staff-organization-scope.helper';
import {
  EMPLOYMENT_MATCH_CLASSES,
  type EmploymentMatchClass,
  type EmploymentRelationshipsDuplicateSignalsQueryDto,
  type EmploymentRelationshipsLinkageListQueryDto,
} from './dto/employment-relationships.dto';

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;
/** Explicit bounds for one signal read; exceeding either sets meta.truncated. */
export const DUPLICATE_SCAN_MAX = 2000;
export const DUPLICATE_PAIR_MAX = 5000;
const SCAN_BATCH = 500;

export interface ScannedStaff {
  id: string;
  national_id: string | null;
  phone: string | null;
  users: { email: string; first_name: string; last_name: string; phone: string | null } | null;
}

/**
 * Comparison keys, held in memory only and never returned. Names compare as an
 * order-free token set, so no Western given/family order is assumed.
 */
function matchKeys(row: ScannedStaff): Record<EmploymentMatchClass, string[]> {
  const email = row.users?.email?.trim().toLowerCase();
  const tokens = `${row.users?.first_name ?? ''} ${row.users?.last_name ?? ''}`
    .toLowerCase().split(/\s+/).filter(Boolean).sort();
  const phones = [row.phone, row.users?.phone]
    .map((p) => (p ?? '').replace(/\D/g, ''))
    .filter((p) => p.length >= 7);
  const nid = (row.national_id ?? '').toUpperCase().replace(/[\s-]/g, '');
  return {
    email: email ? [email] : [],
    name: tokens.length >= 2 ? [tokens.join(' ')] : [],
    phone: [...new Set(phones)],
    national_id: nid ? [nid] : [],
  };
}

/** Pairs sharing at least one class, keyed `${lower}:${higher}` (opaque ids only). */
export function duplicatePairs(rows: readonly ScannedStaff[]): {
  pairs: Map<string, Set<EmploymentMatchClass>>;
  truncated: boolean;
} {
  const pairs = new Map<string, Set<EmploymentMatchClass>>();
  let truncated = false;
  for (const cls of EMPLOYMENT_MATCH_CLASSES) {
    const groups = new Map<string, string[]>();
    for (const row of rows) {
      for (const key of matchKeys(row)[cls]) {
        const ids = groups.get(key) ?? [];
        if (!ids.includes(row.id)) ids.push(row.id);
        groups.set(key, ids);
      }
    }
    for (const ids of groups.values()) {
      for (let i = 0; i < ids.length; i += 1) {
        for (let j = i + 1; j < ids.length; j += 1) {
          const pairKey = ids[i] < ids[j] ? `${ids[i]}:${ids[j]}` : `${ids[j]}:${ids[i]}`;
          if (!pairs.has(pairKey) && pairs.size >= DUPLICATE_PAIR_MAX) {
            truncated = true;
            continue;
          }
          const set = pairs.get(pairKey) ?? new Set<EmploymentMatchClass>();
          set.add(cls);
          pairs.set(pairKey, set);
        }
      }
    }
  }
  return { pairs, truncated };
}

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
    if (!scopeCoversOrganization(scope, query.organization_id)) throw employmentNotFound();
    const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
    const scan = await this.scanLeafStaff(tenantId, scope, query.organization_id);
    const { pairs, truncated } = duplicatePairs(scan.rows);
    const signals = [...pairs.entries()]
      .filter(([key, classes]) =>
        (!query.cursor || key > query.cursor) &&
        attributeMatchOutcome([...classes]).possibleDuplicate)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    const page = signals.slice(0, limit);
    const hasMore = signals.length > limit;
    return {
      data: page.map(([key, classes]) => {
        const [left, right] = key.split(':');
        return {
          left_staff_id: left,
          right_staff_id: right,
          matching_classes: EMPLOYMENT_MATCH_CLASSES.filter((c) => classes.has(c)),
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
    if (!scopeCoversOrganization(scope, query.organization_id)) throw employmentNotFound();
    const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
    if (query.state === 'pending') {
      return { data: [], meta: { limit, hasMore: false, nextCursor: null } };
    }
    const rows = await this.prisma.hr_linkages.findMany({
      where: {
        tenant_id: tenantId,
        AND: [{ organization_id: query.organization_id }, requiredOrganizationRecordScopeWhere(scope)],
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      select: { id: true, kind: true, scope_kind: true, left_ref: true, right_ref: true, created_at: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);
    return {
      data: page.map((r) => ({
        id: r.id,
        kind: r.kind,
        scope_kind: r.scope_kind,
        left_ref: r.left_ref,
        right_ref: r.right_ref,
        state: 'verified' as const,
        created_at: r.created_at ? r.created_at.toISOString() : null,
      })),
      meta: { limit, hasMore, nextCursor: hasMore ? page[page.length - 1].id : null },
    };
  }

  /** Keyset scan of one leaf's live staff; reads one row past the bound to detect truncation. */
  private async scanLeafStaff(tenantId: string, scope: ActorOrganizationScope, organizationId: string) {
    const rows: ScannedStaff[] = [];
    let after: string | undefined;
    while (rows.length <= DUPLICATE_SCAN_MAX) {
      const take = Math.min(SCAN_BATCH, DUPLICATE_SCAN_MAX + 1 - rows.length);
      const batch: ScannedStaff[] = await this.prisma.staff.findMany({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          ...(after ? { id: { gt: after } } : {}),
          ...staffTenantRelationWhere(tenantId, {
            AND: [{ organization_id: organizationId }, requiredOrganizationRecordScopeWhere(scope)],
          }),
        },
        select: {
          id: true,
          national_id: true,
          phone: true,
          users: { select: { email: true, first_name: true, last_name: true, phone: true } },
        },
        orderBy: { id: 'asc' },
        take,
      });
      rows.push(...batch);
      if (batch.length < take) break;
      after = batch[batch.length - 1].id;
    }
    return { rows: rows.slice(0, DUPLICATE_SCAN_MAX), truncated: rows.length > DUPLICATE_SCAN_MAX };
  }
}
