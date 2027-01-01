import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import type { StaffDataPartition } from '../common/capabilities/employment-relationships.capabilities';
import { projectEmployment } from '../common/graph-employment-relationships-policy-helper';
import {
  employmentNotFound,
  isoDateString,
  loadScopedEmployment,
  writeEmploymentAudit,
} from './employment-relationships.helper';
import {
  heldPartitions,
  PARTITION_ROW_SELECT,
  partitionDelegate,
} from './employment-relationships-partition.helper';
import { fromColumns, partitionSelect } from './employment-partition-values';
import { staffTenantRelationWhere } from './staff-organization-scope.helper';
import * as ending from './employment-relationships-endings.helper';
import type { EmploymentRelationshipsListQueryDto } from './dto/employment-relationships.dto';

const DEFAULT_LIMIT = 25;
const MAX_ROWS = 100;

/**
 * BP-EMPLOYMENT-DATA-PURPOSE-001 reads. Employment reads return an allowlisted
 * assignment projection only; sensitive classes are reachable solely through
 * the one-partition endpoint, which needs that partition's own capability and
 * writes an audit fact with the declared purpose in the same transaction.
 */
@Injectable()
export class EmploymentRelationshipsReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  async findOne(
    tenantId: string,
    scope: ActorOrganizationScope,
    employmentId: string,
    roles: readonly string[],
  ) {
    const employment = await loadScopedEmployment(
      this.prisma,
      tenantId,
      scope,
      employmentId,
    );
    const assignments = await this.prisma.hr_staff_assignments.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: employment.organization_id,
        employment_id: employment.id,
      },
      select: {
        id: true,
        kind: true,
        target_id: true,
        effective_from: true,
        effective_to: true,
      },
      orderBy: { id: 'asc' },
      take: MAX_ROWS,
    });
    const endings =
      assignments.length === 0
        ? []
        : await this.prisma.hr_staff_assignment_endings.findMany({
            where: {
              tenant_id: tenantId,
              organization_id: employment.organization_id,
              assignment_id: { in: assignments.map((row) => row.id) },
            },
            select: ending.ENDING_SELECT,
            orderBy: [{ effective_at: 'asc' }, { created_at: 'asc' }],
            take: ending.ENDINGS_MAX + 1,
          });
    return projectEmployment(
      {
        ...this.view(employment),
        assignments: ending.withEndings(assignments, endings),
      },
      heldPartitions(roles),
    );
  }

  async list(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: EmploymentRelationshipsListQueryDto,
    roles: readonly string[],
  ) {
    const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_ROWS);
    const rows = await this.prisma.hr_employments.findMany({
      where: {
        tenant_id: tenantId,
        ...requiredOrganizationRecordScopeWhere(scope),
        ...(query.after ? { id: { gt: query.after } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);
    const held = heldPartitions(roles);
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: page.map((row) => projectEmployment(this.view(row), held)),
      meta: {
        limit,
        hasMore,
        nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
      },
    };
  }

  async readPartition(
    tenantId: string,
    scope: ActorOrganizationScope,
    staffId: string,
    partition: StaffDataPartition,
    purpose: string,
    actorId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const staff = await tx.staff.findFirst({
        where: {
          id: staffId,
          tenant_id: tenantId,
          deleted_at: null,
          ...requiredOrganizationRecordScopeWhere(scope),
          ...staffTenantRelationWhere(tenantId),
        },
        select: { id: true, organization_id: true },
      });
      if (!staff) throw employmentNotFound();
      const employments = await tx.hr_employments.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: staff.organization_id,
          staff_id: staff.id,
        },
        select: { id: true },
        orderBy: { id: 'asc' },
        take: MAX_ROWS,
      });
      const rows = await partitionDelegate(tx, partition).findMany({
        where: {
          tenant_id: tenantId,
          organization_id: staff.organization_id,
          employment_id: { in: employments.map((e) => e.id) },
        },
        orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
        select: { ...PARTITION_ROW_SELECT, ...partitionSelect(partition) },
        take: MAX_ROWS,
      });
      await writeEmploymentAudit(tx, {
        tenantId,
        organizationId: staff.organization_id,
        actorId,
        action: `employment.partition.read.${partition}`,
        resourceType: 'staff',
        resourceId: staff.id,
        changes: { partition, purpose, rows: rows.length },
      });
      return {
        partition,
        data: rows.map((row) => ({
          id: row.id,
          employment_id: row.employment_id,
          classification: row.classification,
          payload: row.payload_ciphertext
            ? (JSON.parse(
                this.encryption.decrypt(row.payload_ciphertext),
              ) as unknown)
            : fromColumns(partition, row, this.encryption),
        })),
      };
    });
  }

  private view(row: {
    id: string;
    organization_id: string;
    status: string;
    effective_from: Date;
    effective_to: Date | null;
  }) {
    return {
      id: row.id,
      organization_id: row.organization_id,
      status: row.status,
      effective_from: isoDateString(row.effective_from),
      effective_to: isoDateString(row.effective_to),
    };
  }
}
