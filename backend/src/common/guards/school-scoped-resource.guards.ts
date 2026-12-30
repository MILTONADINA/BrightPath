import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { RoleScopedRequest } from '../../auth/roles.guard';
import { isLearnerOnly } from '../../grades/grades-learner-visibility.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { requireRequestUserId } from './request-user-id';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../organization-scope.helper';
import {
  readerAuthorityIn,
  sectionReadRelationshipHolds,
  studentReadRelationshipHolds,
} from './student-read-relationship';

/**
 * INV-TENANCY-013 — a by-id read of a school-owned record carries tenant,
 * school and resource predicates derived from the authenticated principal's
 * route-authorizing role rows (ADR-006), never from the caller-supplied id.
 *
 * These guards run AFTER RolesGuard (which publishes `organizationScope` and
 * `authorizedRoles`). Each issues one query whose WHERE holds
 * `id + tenant_id + school scope`; a miss is a 404, identical for "does not
 * exist", "another tenant" and "sibling school", so nothing is revealed.
 */
type ScopedRequest = RoleScopedRequest & {
  params?: Record<string, string>;
  query?: Record<string, unknown>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NO_SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [],
};

/** Scope of the rows that authorized this route; none when absent (fail closed). */
export function requestSchoolScope(
  req: Pick<RoleScopedRequest, 'organizationScope'>,
): ActorOrganizationScope {
  return req.organizationScope ?? NO_SCOPE;
}

/**
 * Prisma fragment restricting `students` to the caller's schools. Parent and
 * student callers are authorized by the guardian / self relationship that
 * ParentChildGuard proves, so they get no school predicate.
 */
export function studentReadScopeWhere(req: {
  organizationScope?: ActorOrganizationScope;
  authorizedRoles?: readonly string[];
}): Prisma.studentsWhereInput {
  if (isLearnerOnly(req.authorizedRoles)) return {};
  return requiredOrganizationRecordScopeWhere(requestSchoolScope(req));
}

// @Injectable on the base is load-bearing: the subclasses declare no
// constructor, so Nest reads PrismaService from THIS class's emitted
// `design:paramtypes`. Without it every guarded route gets `prisma === undefined`.
@Injectable()
abstract class SchoolScopedResourceGuard implements CanActivate {
  protected readonly logger = new Logger(this.constructor.name);

  constructor(protected readonly prisma: PrismaService) {}

  protected abstract readonly params: readonly string[];
  protected abstract readonly label: string;
  /**
   * Query-string names that carry the same resource id on routes with no path
   * param (e.g. `GET /enrollments/check?studentId=`). A present value that is not
   * a UUID is refused with 400 before it can reach the database.
   */
  protected readonly queryParams: readonly string[] = [];
  protected abstract exists(
    id: string,
    tenantId: string,
    req: ScopedRequest,
  ): Promise<boolean>;

  /** Parent/student relationship readers are decided by ParentChildGuard. */
  protected skip(_req: ScopedRequest): boolean {
    return false;
  }

  /**
   * The resource id a query-only route names. An absent value is left to the
   * route's own validation; a PRESENT value that is not a single UUID is
   * refused here (400) instead of being waved through unchecked (fail closed).
   */
  private queryId(req: ScopedRequest): string | undefined {
    for (const name of this.queryParams) {
      const value = req.query?.[name];
      if (value === undefined) continue;
      if (typeof value === 'string' && UUID.test(value)) return value;
      throw new BadRequestException(`${name} must be a UUID`);
    }
    return undefined;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<ScopedRequest>();
    // Guards precede parameter pipes: reject malformed path IDs before any
    // school lookup OR delegation to the parent/self relationship guard.
    for (const name of this.params) {
      const value = req.params?.[name];
      if (
        value !== undefined &&
        (typeof value !== 'string' || !UUID.test(value))
      ) {
        throw new BadRequestException(`${name} must be a UUID`);
      }
    }
    if (this.skip(req)) return true;
    const id =
      this.params
        .map((name) => req.params?.[name])
        .find((value): value is string => typeof value === 'string') ??
      this.queryId(req);
    if (!id) return true;
    const tenantId = req.user?.tenant_id;
    if (!tenantId || !(await this.exists(id, tenantId, req))) {
      this.logger.warn(
        `School-scope denial: ${this.label} not in caller scope`,
      );
      throw new NotFoundException(`${this.label} not found`);
    }
    return true;
  }
}

/**
 * `:id` / `:studentId` must be a student in the caller's school and, for a
 * teacher, one the teacher teaches this academic year (ADR-006 relationship
 * grant). Out of scope or out of relationship is the same 404.
 */
@Injectable()
export class StudentSchoolScopeGuard extends SchoolScopedResourceGuard {
  protected readonly params = ['studentId', 'id'];
  protected readonly queryParams = ['studentId'];
  protected readonly label = 'Student';

  protected skip(req: ScopedRequest): boolean {
    return isLearnerOnly(req.authorizedRoles);
  }

  protected async exists(id: string, tenantId: string, req: ScopedRequest) {
    const row = await this.prisma.students.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        ...studentReadScopeWhere(req),
      },
      select: { id: true, organization_id: true },
    });
    if (row === null) return false;
    return studentReadRelationshipHolds(
      this.prisma,
      {
        tenantId,
        userId: requireRequestUserId(req),
        authorizedRoleRows: req.authorizedRoleRows,
      },
      row,
    );
  }
}

/**
 * `:classSectionId` must be a section of a class in the caller's school and,
 * for a teacher, one the teacher is the class teacher of or is timetabled in
 * (the roster counterpart of the per-student relationship grant).
 */
@Injectable()
export class ClassSectionSchoolScopeGuard extends SchoolScopedResourceGuard {
  protected readonly params = ['classSectionId'];
  protected readonly label = 'Class section';

  protected async exists(id: string, tenantId: string, req: ScopedRequest) {
    const scope = requestSchoolScope(req);
    const row = await this.prisma.class_sections.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        // A section with no class belongs to no school: only a tenant-wide
        // reader may see it, so the class predicate applies to school scopes.
        ...(scope.tenantWide
          ? {}
          : {
              classes: {
                is: {
                  tenant_id: tenantId,
                  organization_id: { in: scope.organizationIds },
                },
              },
            }),
      },
      select: {
        id: true,
        classes: { select: { tenant_id: true, organization_id: true } },
      },
    });
    if (row === null) return false;
    if (!row.classes) {
      return scope.tenantWide && readerAuthorityIn(req, null) === 'school';
    }
    if (row.classes.tenant_id !== tenantId) return false;
    return sectionReadRelationshipHolds(
      this.prisma,
      {
        tenantId,
        userId: requireRequestUserId(req),
        authorizedRoleRows: req.authorizedRoleRows,
      },
      { id: row.id, organization_id: row.classes.organization_id },
    );
  }
}

/**
 * `:id` must be an enrollment of a student in the caller's school and, for a
 * teacher, of a student the teacher teaches (same grant as `students/:id`).
 */
@Injectable()
export class EnrollmentSchoolScopeGuard extends SchoolScopedResourceGuard {
  protected readonly params = ['id'];
  protected readonly label = 'Enrollment';

  protected async exists(id: string, tenantId: string, req: ScopedRequest) {
    const row = await this.prisma.student_enrollments.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        students: {
          is: {
            tenant_id: tenantId,
            deleted_at: null,
            ...requiredOrganizationRecordScopeWhere(requestSchoolScope(req)),
          },
        },
      },
      select: {
        id: true,
        students: { select: { id: true, organization_id: true } },
      },
    });
    if (row === null || !row.students) return false;
    return studentReadRelationshipHolds(
      this.prisma,
      {
        tenantId,
        userId: requireRequestUserId(req),
        authorizedRoleRows: req.authorizedRoleRows,
      },
      row.students,
    );
  }
}
