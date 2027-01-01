import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../../common/keyset-pagination.helper';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import {
  CONDUCT_DEFAULT_PAGE,
  CONDUCT_MAX_PAGE,
  ConductCasePageDto,
  ConductCaseSummaryDto,
  ConductKeysetQueryDto,
} from '../dto/conduct-case-list.dto';
import { resolveEvidenceScope } from './conduct-evidence-custody.helper';
import {
  decidePartitions,
  grantedSchoolLeaves,
  loadPrincipalGrants,
} from './conduct-purpose-access.helper';

/** The learner-facing status of a case with no intake allegation row yet. */
const DEFAULT_LEARNER_STATUS = 'allegation';

/**
 * FR-008 / US-60.3 / FR-021: the conduct case list. A case is a behaviour
 * incident. Only school leaves where the caller holds a current purpose grant
 * are listed (a school-admin, group-root or guardian role adds no leaf), every
 * query carries the tenant and an explicit school-leaf predicate, and each row
 * names granted partitions and withheld partitions by class name only. No
 * partition content is returned here (minimum disclosure).
 */
@Injectable()
export class ConductCaseListService {
  constructor(private readonly prisma: PrismaService) {}

  async listCases(
    tenantId: string,
    principalId: string,
    query: ConductKeysetQueryDto,
    now: Date = new Date(),
  ): Promise<ConductCasePageDto> {
    const limit = Math.min(
      Math.max(query.limit ?? CONDUCT_DEFAULT_PAGE, 1),
      CONDUCT_MAX_PAGE,
    );
    const cursor = decodeCreatedAtCursor(query.cursor);
    const scope = await resolveEvidenceScope(
      this.prisma,
      tenantId,
      principalId,
      DISCIPLINE_READ_ROLES,
    );
    const grants = await loadPrincipalGrants(
      this.prisma,
      tenantId,
      principalId,
      scope.organizationIds,
      now,
    );
    const leaves = grantedSchoolLeaves(
      grants,
      scope,
      principalId,
      tenantId,
      now,
    );
    if (leaves.length === 0) return { items: [], next_cursor: null };

    const rows = await this.prisma.behavior_incidents.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        AND: [
          {
            OR: grants
              .filter((grant) => leaves.includes(grant.organizationId))
              .map((grant) => ({
                students: { organization_id: grant.organizationId },
                ...(grant.incidentId == null ? {} : { id: grant.incidentId }),
              })),
          },
        ],
        students: {
          tenant_id: tenantId,
          deleted_at: null,
          organization_id: { in: leaves },
        },
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(cursor),
      select: {
        id: true,
        created_at: true,
        students: { select: { organization_id: true } },
        conduct_allegations: {
          where: { tenant_id: tenantId, organization_id: { in: leaves } },
          orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
          take: 1,
          select: {
            id: true,
            learner_status: true,
            reported_at_instant: true,
          },
        },
      },
    });
    const page = toCursorPage(rows, limit, 0);
    const items = page.data.map((row): ConductCaseSummaryDto => {
      const decision = decidePartitions(
        grants,
        principalId,
        tenantId,
        row.students.organization_id,
        now,
        row.id,
      );
      const allegation = row.conduct_allegations[0] ?? null;
      return {
        incident_id: row.id,
        allegation_id: allegation?.id ?? null,
        learner_status: allegation?.learner_status ?? DEFAULT_LEARNER_STATUS,
        reported_at: allegation
          ? allegation.reported_at_instant.toISOString()
          : null,
        granted_partitions: decision.granted,
        withheld_partitions: decision.denied,
      };
    });
    return { items, next_cursor: page.meta.nextCursor };
  }
}
