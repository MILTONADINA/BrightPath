import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { cohortScopeWhere } from './cohort-totals.helper';
import {
  CohortTooLargeError,
  type CohortExportSource,
} from './cohort-export-ports';
import type {
  CohortSnapshotMember,
  SourceRowVersion,
} from './cohort-export-snapshot.helper';

/** Bounded member read; a larger cohort is refused (typed), never silently truncated. */
export const ROSTER_MEMBER_READ_CEILING = 20_000;

const STATUS_ALLOW_LIST = new Set([
  'active',
  'suspended',
  'withdrawn',
  'graduated',
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * BPB-API-COHORT-EXPORT FR-001/FR-006: the administrative student roster cohort.
 * Tenant and leaf predicates are in the `where` before the read; filters are an
 * allow-list (unknown keys or values are refused, never interpolated). Withdrawn
 * students stay reachable by design when the filter selects them (retained history).
 */
@Injectable()
export class CohortExportStudentRosterSource implements CohortExportSource {
  readonly purpose = 'ADMINISTRATIVE_REPORT' as const;
  readonly columns = [
    'admission_number',
    'first_name',
    'last_name',
    'current_status',
  ] as const;
  readonly format = 'csv' as const;
  readonly template_id = 'student-roster';
  readonly template_version = '1';

  constructor(private readonly prisma: PrismaService) {}

  async resolveMembers(
    tenantId: string,
    scope: ActorOrganizationScope,
    filters: Record<string, string>,
  ): Promise<CohortSnapshotMember[]> {
    // AND, never spread: a caller filter on organization_id must narrow the scope
    // predicate, not replace it.
    const where = {
      AND: [
        cohortScopeWhere(tenantId, scope),
        rosterFilterWhere(filters),
        { deleted_at: null },
      ],
    };
    const rows = await this.prisma.students.findMany({
      where,
      select: { id: true, organization_id: true, updated_at: true },
      orderBy: { id: 'asc' },
      take: ROSTER_MEMBER_READ_CEILING + 1,
    });
    if (rows.length > ROSTER_MEMBER_READ_CEILING)
      throw new CohortTooLargeError();
    return rows.map((r) => ({
      source_id: r.id,
      organization_id: r.organization_id,
      source_version: r.updated_at.toISOString(),
    }));
  }

  async readRows(
    tenantId: string,
    organizationIds: readonly string[],
    sourceIds: readonly string[],
  ): Promise<{
    versions: SourceRowVersion[];
    rows: Record<string, unknown>[];
  }> {
    const rows = await this.prisma.students.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: { in: [...organizationIds] },
        id: { in: [...sourceIds] },
      },
      select: {
        id: true,
        tenant_id: true,
        organization_id: true,
        updated_at: true,
        admission_number: true,
        first_name: true,
        last_name: true,
        current_status: true,
      },
      orderBy: { id: 'asc' },
      take: sourceIds.length,
    });
    return {
      versions: rows.map((r) => ({
        source_id: r.id,
        tenant_id: r.tenant_id,
        organization_id: r.organization_id,
        source_version: r.updated_at.toISOString(),
      })),
      rows: rows.map((r) => ({
        admission_number: r.admission_number,
        first_name: r.first_name,
        last_name: r.last_name,
        current_status: r.current_status,
      })),
    };
  }
}

/** FR-003 allow-list: only known keys with validated values reach the query. */
export function rosterFilterWhere(filters: Record<string, string>): {
  organization_id?: string;
  current_status?: string;
} {
  const out: { organization_id?: string; current_status?: string } = {};
  for (const [key, value] of Object.entries(filters)) {
    if (key === 'organization_id' && UUID.test(value)) {
      out.organization_id = value;
    } else if (key === 'current_status' && STATUS_ALLOW_LIST.has(value)) {
      out.current_status = value;
    } else {
      throw new Error(`filter ${key} is not allowed`);
    }
  }
  return out;
}
