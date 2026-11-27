import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import {
  ACADEMIC_VERSION_PAGE_MAX,
  academicVersionNotFound,
  fromDbDate,
} from './academic-version-common.helper';
import type {
  RecordBoundaryResourceListQueryDto,
  RecordBoundaryResourcePublishDto,
} from './dto/record-boundary-resource.dto';

type Db = PrismaService | Prisma.TransactionClient;

export const RESOURCE_SELECT = {
  id: true,
  resource_key: true,
  version_no: true,
  name: true,
  resource_kind: true,
  capacity: true,
  effective_from: true,
  availability: true,
  accessibility: true,
  safety_assertions: true,
  evidence_provenance: true,
  status: true,
  published_at: true,
  intent_id: true,
  intent_digest: true,
} as const;

export type ResourceRow = Prisma.academic_resource_versionsGetPayload<{
  select: typeof RESOURCE_SELECT;
}>;

interface StoredSafety {
  kind: string;
  evidence_ref: string | null;
  expires_on: string | null;
}

/**
 * Every recorded safety assertion is UNVERIFIED, or EXPIRED once its day has passed.
 * A definition never certifies physical safety, so `satisfies_safety_gate` is always
 * false here; only a separate, approved verification may change that (FR-037, FR-038).
 */
export function toResourceView(row: ResourceRow, today: string) {
  const safety = (row.safety_assertions as unknown as StoredSafety[]).map(
    (s) => ({
      ...s,
      label:
        s.expires_on !== null && s.expires_on < today
          ? 'EXPIRED'
          : 'UNVERIFIED',
      satisfies_safety_gate: false,
    }),
  );
  return {
    id: row.id,
    resource_key: row.resource_key,
    version_no: row.version_no,
    name: row.name,
    resource_kind: row.resource_kind,
    capacity: row.capacity,
    effective_from: fromDbDate(row.effective_from),
    availability:
      row.availability as unknown as RecordBoundaryResourcePublishDto['availability'],
    accessibility: row.accessibility,
    safety_assertions: safety,
    evidence_provenance: row.evidence_provenance,
    status: row.status,
    published_at: row.published_at.toISOString(),
    reserves_capacity: false,
  };
}

export type ResourceView = ReturnType<typeof toResourceView>;

/** Declared values that pass field validation but are still impossible refuse (FR-038). */
export function assertResourceValues(
  dto: RecordBoundaryResourcePublishDto,
): void {
  const bad = dto.availability.find((w) => w.ends_at <= w.starts_at);
  const kinds = dto.safety_assertions.map((s) => s.kind);
  if (bad || new Set(kinds).size !== kinds.length) {
    throw new DomainException(
      ErrorCode.ACADEMIC_RESOURCE_VALUE_INVALID,
      bad
        ? 'An availability window must end after it starts.'
        : 'Each safety assertion kind may appear once.',
    );
  }
}

/** Stored form of the declared safety assertions: never a verified claim. */
export function storedSafety(
  dto: RecordBoundaryResourcePublishDto,
): StoredSafety[] {
  return dto.safety_assertions.map((s) => ({
    kind: s.kind,
    evidence_ref: s.evidence_ref ?? null,
    expires_on: s.expires_on ?? null,
  }));
}

export async function listResources(
  db: Db,
  tenantId: string,
  organizationId: string,
  query: RecordBoundaryResourceListQueryDto,
  today: string,
) {
  const limit = Math.min(query.limit ?? 50, ACADEMIC_VERSION_PAGE_MAX);
  const rows = await db.academic_resource_versions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      status: 'published',
      ...(query.cursor ? { id: { gt: query.cursor } } : {}),
    },
    select: RESOURCE_SELECT,
    orderBy: { id: 'asc' },
    take: limit + 1,
  });
  const hasMore = rows.length > limit;
  const data = (hasMore ? rows.slice(0, limit) : rows).map((r) =>
    toResourceView(r, today),
  );
  return {
    data,
    meta: {
      limit,
      hasMore,
      nextCursor: hasMore ? data[data.length - 1].id : null,
    },
  };
}

export async function resourceHistory(
  db: Db,
  tenantId: string,
  organizationId: string,
  resourceKey: string,
  today: string,
): Promise<ResourceView[]> {
  const rows = await db.academic_resource_versions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      resource_key: resourceKey,
    },
    select: RESOURCE_SELECT,
    orderBy: { version_no: 'desc' },
    take: ACADEMIC_VERSION_PAGE_MAX,
  });
  if (rows.length === 0) throw academicVersionNotFound('Resource');
  return rows.map((r) => toResourceView(r, today));
}
