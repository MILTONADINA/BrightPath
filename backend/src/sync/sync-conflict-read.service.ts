import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { ATTENDANCE_WRITE_ROLES } from '../attendance/attendance-access';
import { GRADE_WRITE_ROLES } from '../grades/grades-access';
import { readConflictRowAsCaller } from './sync-conflict-content.helper';
import {
  resolveActorCapabilityOrganizationScope,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';

export type ConflictReadableTable = 'attendance_records' | 'grades';

/** The capability roles that authorize reading each table's conflict evidence. */
const CONFLICT_READ_CAPABILITY: Record<
  ConflictReadableTable,
  readonly string[]
> = {
  attendance_records: ATTENDANCE_WRITE_ROLES,
  grades: GRADE_WRITE_ROLES,
};

@Injectable()
export class SyncConflictReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authz: SyncDeleteAuthzService,
  ) {}

  async read(
    table: string,
    id: string,
    tenantId: string,
    userId: string,
    roles?: string[],
  ) {
    if (table !== 'attendance_records' && table !== 'grades') {
      throw new BadRequestException(
        `Conflict reads are not supported for '${table}'`,
      );
    }
    // School scope (ADR-006) is applied inside the lookup, before any authz
    // error: a row in a school outside the actor's scope is indistinguishable
    // from an absent row (identical 404, no 403 oracle).
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      userId,
      CONFLICT_READ_CAPABILITY[table],
    );
    const select = { id: true, updated_at: true } as const;
    const row =
      table === 'attendance_records'
        ? await this.prisma.attendance_records.findFirst({
            where: {
              id,
              tenant_id: tenantId,
              ...schoolPredicate(scope, 'classes'),
            },
            select,
          })
        : await this.prisma.grades.findFirst({
            where: {
              id,
              tenant_id: tenantId,
              ...schoolPredicate(scope, 'class_sections'),
            },
            select,
          });
    if (!row) throw new NotFoundException('Record not found');
    await this.authz.assertCanDelete(table, id, tenantId, userId, roles);
    // FR-032: content only as the normal read gives it; else id and version.
    const seen = await readConflictRowAsCaller(table, id, {
      prisma: this.prisma,
      tenantId,
      userId,
    });
    return seen ?? { id: row.id, updated_at: row.updated_at };
  }
}

/**
 * School predicate on the owning class (classes.organization_id). Tenant-wide
 * authority adds nothing; a school-scoped actor is confined to its own schools.
 */
function schoolPredicate(
  scope: ActorOrganizationScope,
  relation: 'classes' | 'class_sections',
): Record<string, unknown> {
  if (scope.tenantWide) return {};
  const organization_id = { in: scope.organizationIds };
  return relation === 'classes'
    ? { classes: { organization_id } }
    : { class_sections: { classes: { organization_id } } };
}
