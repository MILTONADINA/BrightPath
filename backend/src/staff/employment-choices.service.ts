import { Injectable } from '@nestjs/common';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { isoDateString } from './employment-relationships.helper';
import { staffTenantRelationWhere } from './staff-organization-scope.helper';
import type { EmploymentChoicesQueryDto } from './employment-choices.dto';
import type { EmploymentChoiceSchools } from './employment-relationships-capability.guard';

const MAX_ROWS = 100;

/**
 * Feature 17 CAP-READ: what the employment screen picks from. Name, ids and,
 * where reading is held, the active period and any live exit; nothing else of
 * the staff record.
 */
@Injectable()
export class EmploymentChoicesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: EmploymentChoicesQueryDto,
    held: EmploymentChoiceSchools,
  ) {
    const limit = Math.min(query.limit ?? MAX_ROWS, MAX_ROWS);
    const scoped = requiredOrganizationRecordScopeWhere(scope);
    const found = await this.prisma.staff.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        // One `id` filter: the relation predicate below owns `AND`.
        id: {
          ...(query.cursor ? { gt: query.cursor } : {}),
          ...(query.staff_id ? { equals: query.staff_id } : {}),
        },
        ...staffTenantRelationWhere(tenantId, scoped),
      },
      select: {
        id: true,
        organization_id: true,
        users: { select: { first_name: true, last_name: true } },
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const staff = found.slice(0, limit);
    const schools = await this.prisma.organizations.findMany({
      where: {
        tenant_id: tenantId,
        id: { in: [...new Set(staff.map((row) => row.organization_id))] },
      },
      select: { id: true, name: true },
      take: MAX_ROWS,
    });
    const records = await this.employments(tenantId, scope, staff, held);
    return {
      pagination: 'LIVE_KEYSET' as const,
      data: staff.map((row) => ({
        staff_id: row.id,
        organization_id: row.organization_id,
        school_name:
          schools.find((school) => school.id === row.organization_id)?.name ??
          '',
        display_name:
          [row.users.first_name, row.users.last_name]
            .filter(Boolean)
            .join(' ')
            .trim() || 'Unnamed',
        employment:
          records.find(
            (record) =>
              record.staff_id === row.id &&
              record.organization_id === row.organization_id,
          )?.view ?? null,
      })),
      next_cursor: found.length > limit ? (staff.at(-1)?.id ?? null) : null,
    };
  }

  /**
   * The latest active record of each listed person, at their own school. A
   * school where only a partition is written shows the id and version to write
   * against; a school where only linking is held shows no record.
   */
  private async employments(
    tenantId: string,
    scope: ActorOrganizationScope,
    staff: { id: string }[],
    held: EmploymentChoiceSchools,
  ) {
    if (staff.length === 0) return [];
    const scoped = requiredOrganizationRecordScopeWhere(scope);
    const rows = await this.prisma.hr_employments.findMany({
      where: {
        tenant_id: tenantId,
        staff_id: { in: staff.map((row) => row.id) },
        status: 'active',
        ...scoped,
      },
      distinct: ['staff_id', 'organization_id'],
      orderBy: [
        { staff_id: 'asc' },
        { organization_id: 'asc' },
        { effective_from: 'desc' },
      ],
      take: MAX_ROWS * 2,
    });
    const shown = rows.filter((row) =>
      [...held.read, ...held.write].includes(row.organization_id),
    );
    const exits = await this.prisma.hr_exit_transitions.findMany({
      where: {
        tenant_id: tenantId,
        employment_id: {
          in: shown
            .filter((row) => held.read.includes(row.organization_id))
            .map((row) => row.id),
        },
        state: { in: ['scheduled', 'effected'] },
        ...scoped,
      },
      orderBy: { id: 'asc' },
      take: MAX_ROWS * 2,
    });
    return shown.map((row) => {
      const read = held.read.includes(row.organization_id);
      const exit = exits.find((each) => each.employment_id === row.id);
      return {
        staff_id: row.staff_id,
        organization_id: row.organization_id,
        view: {
          id: row.id,
          current_version: row.current_version,
          effective_from: read ? isoDateString(row.effective_from) : null,
          effective_to: read ? isoDateString(row.effective_to) : null,
          exit: exit
            ? {
                id: exit.id,
                state: exit.state,
                effective_at: exit.effective_at.toISOString(),
              }
            : null,
        },
      };
    });
  }
}
