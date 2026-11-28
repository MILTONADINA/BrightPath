import { PrismaService } from '../prisma/prisma.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { staffTenantRelationWhere } from './staff-organization-scope.helper';
import {
  EMPLOYMENT_MATCH_CLASSES,
  type EmploymentMatchClass,
} from './dto/employment-relationships.dto';

/** Explicit bounds for one signal read; exceeding either sets meta.truncated. */
export const DUPLICATE_SCAN_MAX = 2000;
export const DUPLICATE_PAIR_MAX = 5000;
const SCAN_BATCH = 500;

export interface ScannedStaff {
  id: string;
  national_id: string | null;
  phone: string | null;
  users: {
    email: string;
    first_name: string;
    last_name: string;
    phone: string | null;
  } | null;
}

/**
 * Comparison keys, held in memory only and never returned. Names compare as an
 * order-free token set, so no Western given/family order is assumed.
 */
function matchKeys(row: ScannedStaff): Record<EmploymentMatchClass, string[]> {
  const email = row.users?.email?.trim().toLowerCase();
  const tokens = `${row.users?.first_name ?? ''} ${row.users?.last_name ?? ''}`
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .sort();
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
          const pairKey =
            ids[i] < ids[j] ? `${ids[i]}:${ids[j]}` : `${ids[j]}:${ids[i]}`;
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

/** Keyset scan of one leaf's live staff; reads one row past the bound to detect truncation. */
export async function scanLeafStaff(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  organizationId: string,
) {
  const rows: ScannedStaff[] = [];
  let after: string | undefined;
  while (rows.length <= DUPLICATE_SCAN_MAX) {
    const take = Math.min(SCAN_BATCH, DUPLICATE_SCAN_MAX + 1 - rows.length);
    const batch: ScannedStaff[] = await prisma.staff.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        ...(after ? { id: { gt: after } } : {}),
        ...staffTenantRelationWhere(tenantId, {
          AND: [
            { organization_id: organizationId },
            requiredOrganizationRecordScopeWhere(scope),
          ],
        }),
      },
      select: {
        id: true,
        national_id: true,
        phone: true,
        users: {
          select: {
            email: true,
            first_name: true,
            last_name: true,
            phone: true,
          },
        },
      },
      orderBy: { id: 'asc' },
      take,
    });
    rows.push(...batch);
    if (batch.length < take) break;
    after = batch[batch.length - 1].id;
  }
  return {
    rows: rows.slice(0, DUPLICATE_SCAN_MAX),
    truncated: rows.length > DUPLICATE_SCAN_MAX,
  };
}
