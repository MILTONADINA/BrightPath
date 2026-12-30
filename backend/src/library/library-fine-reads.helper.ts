import type { PrismaService } from '../prisma/prisma.service';
import { toCursorPage } from '../common/keyset-pagination.helper';
import { fixedMoneyFromMinorUnits } from '../finance/exact-decimal.helper';
import type { LibraryCursorListQueryDto } from './dto/library-cursor-list.dto';
import type { LibraryFineAppealListQueryDto } from './dto/library-reads.dto';
import {
  fineSourceKey,
  readFineHeadroomBySource,
} from './library-fine-obligation.helper';
import {
  libraryPageCursor,
  libraryPageLimit,
} from './library-list-pages.helper';
import type { LibraryReadScope } from './library-custody-reads.helper';

const DAY_MS = 86_400_000;
const ORDER = [{ created_at: 'desc' as const }, { id: 'desc' as const }];

function dateOnly(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  return typeof value === 'string'
    ? value.slice(0, 10)
    : value.toISOString().slice(0, 10);
}

/**
 * FR-006 Fines and appeals view: obligations with currency, policy version, the
 * exact decimal amount string and the source's remaining headroom (FR-009,
 * computed by library-fine-obligation.helper.ts). Each row keeps its own
 * currency; nothing is summed across rows. Tenant and leaf school are both
 * predicated on the obligation row.
 */
export async function listFineObligationsPage(
  prisma: PrismaService,
  scope: LibraryReadScope,
  query: LibraryCursorListQueryDto,
) {
  const limit = libraryPageLimit(query);
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const [rows, total] = await Promise.all([
    prisma.library_fine_obligations.findMany({
      where,
      include: {
        library_fine_policy_versions: {
          select: { version: true, max_amount_per_source: true },
        },
        library_fines: { select: { status: true } },
      },
      orderBy: ORDER,
      take: limit + 1,
      ...libraryPageCursor(query),
    }),
    prisma.library_fine_obligations.count({ where }),
  ]);
  const page = toCursorPage(rows, limit, total);
  const headroom = await readFineHeadroomBySource(
    prisma,
    scope.tenantId,
    scope.organizationId,
    page.data.map((r) => ({
      sourceKind: r.source_kind,
      sourceId: r.source_id,
      maxPerSource: r.library_fine_policy_versions.max_amount_per_source,
    })),
  );
  return {
    ...page,
    data: page.data.map((r) => ({
      id: r.id,
      fine_id: r.fine_id,
      source_kind: r.source_kind,
      source_id: r.source_id,
      amount: fixedMoneyFromMinorUnits(r.amount_minor),
      currency: r.currency,
      policy_version_id: r.policy_version_id,
      policy_version: r.library_fine_policy_versions.version,
      fine_status: r.library_fines?.status ?? null,
      remaining_headroom:
        headroom.get(fineSourceKey(r.source_kind, r.source_id)) ?? '0.00',
      created_at: r.created_at,
    })),
  };
}

/**
 * FR-006 appeals list with the appeal-window end taken from the policy version
 * bound to the fine (assessment date plus appeal_window_days, inclusive, the
 * same rule the filing path applies).
 */
export async function listFineAppealsPage(
  prisma: PrismaService,
  scope: LibraryReadScope,
  query: LibraryFineAppealListQueryDto,
) {
  const limit = libraryPageLimit(query);
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    ...(query.status ? { status: query.status } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.library_fine_appeals.findMany({
      where,
      include: {
        library_fines: {
          select: {
            currency: true,
            assessed_on: true,
            library_fine_policy_versions: {
              select: { version: true, appeal_window_days: true },
            },
          },
        },
      },
      orderBy: ORDER,
      take: limit + 1,
      ...libraryPageCursor(query),
    }),
    prisma.library_fine_appeals.count({ where }),
  ]);
  const page = toCursorPage(rows, limit, total);
  return {
    ...page,
    data: page.data.map((r) => {
      const fine = r.library_fines;
      const policy = fine?.library_fine_policy_versions ?? null;
      const windowEnd =
        fine?.assessed_on && policy
          ? new Date(
              fine.assessed_on.getTime() + policy.appeal_window_days * DAY_MS,
            )
          : null;
      return {
        id: r.id,
        fine_id: r.fine_id,
        filed_by: r.filed_by,
        filed_on: dateOnly(r.filed_on),
        timely: r.timely,
        reason: r.reason,
        disputed_amount: r.disputed_amount.toFixed(2),
        currency: fine?.currency ?? null,
        status: r.status,
        decided_by: r.decided_by,
        decided_on: dateOnly(r.decided_on),
        decision_reason: r.decision_reason,
        appeal_window_ends_on: dateOnly(windowEnd),
        policy_version: policy?.version ?? null,
        created_at: r.created_at,
      };
    }),
  };
}
