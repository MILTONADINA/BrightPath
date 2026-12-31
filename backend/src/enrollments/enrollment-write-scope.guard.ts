import { canonicalId } from '../common/validation/canonical-uuid';
import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { classSectionOrganizationWhere } from '../classes/class-organization-access.helper';
import { requestSchoolScope } from '../common/guards/school-scoped-resource.guards';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import { requireRequestTenantId } from '../common/guards/request-user-id';
import { PrismaService } from '../prisma/prisma.service';
import { findMembershipTarget } from '../enrolment-read/membership-exit.helper';
import { hasMembershipStore } from '../enrolment-read/membership-store';
import {
  holdsTeacherBoundRow,
  sectionsTeachingRelationshipHolds,
  teachingRelationshipHolds,
} from './enrollment-write-teaching.helper';

/** The DTOs' `ArrayMaxSize(100)`: the most ids one list in a write body may carry. */
const MAX_LIST_ITEMS = 100;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type WriteRequest = RoleScopedRequest & {
  params?: Record<string, unknown>;
  body?: Record<string, unknown>;
};

/** The UUID-shaped string `value` is; anything else (incl. an array) is left to DTO validation. */
function uuid(value: unknown): string[] {
  return typeof value === 'string' && UUID.test(value)
    ? [canonicalId(value)]
    : [];
}

/**
 * The UUID-shaped entries of `value`, for the few keys whose DTO field IS a
 * list (and so were length-capped above). Every other key takes a scalar only:
 * an array there is a DTO 400, and must not reach an `id: { in }` count.
 */
function uuidList(value: unknown): string[] {
  return Array.isArray(value) ? value.flatMap(uuid) : [];
}

function field(source: unknown, key: string): unknown {
  return source !== null && typeof source === 'object'
    ? (source as Record<string, unknown>)[key]
    : undefined;
}

/**
 * INV-TENANCY-013 for enrollment WRITES. A write names enrollments, students
 * and sections by id (path, body, or items of a bulk body); each must be a row
 * of the caller's tenant AND school. One tenant + school + id query per kind;
 * any id that matches nothing - missing, another tenant, a sibling school - is
 * the same 404 for the whole request (no existence oracle, no partial write).
 * Ids that are not UUIDs are skipped here and refused by the DTO pipe (400).
 */
@Injectable()
export class EnrollmentWriteScopeGuard implements CanActivate {
  private readonly logger = new Logger(EnrollmentWriteScopeGuard.name);

  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<WriteRequest>();
    const tenantId = requireRequestTenantId(req);
    const body = req.body ?? {};
    // The DTO pipe runs after guards. Refuse an oversized list here so it
    // never reaches the `id: { in }` counts below (same 400 the DTO gives).
    for (const key of ['enrollments', 'studentIds', 'enrollmentIds']) {
      const list = body[key];
      if (Array.isArray(list) && list.length > MAX_LIST_ITEMS) {
        throw new BadRequestException(
          `${key} must contain no more than ${MAX_LIST_ITEMS} items`,
        );
      }
    }
    const items = Array.isArray(body.enrollments) ? body.enrollments : [];

    const enrollmentIds = [
      ...uuid(req.params?.id),
      ...uuidList(body.enrollmentIds),
    ];
    const studentIds = [
      ...uuid(body.student_id),
      ...uuidList(body.studentIds),
      ...items.flatMap((item) => uuid(field(item, 'student_id'))),
    ];
    const sectionIds = [
      body.class_section_id,
      body.classSectionId,
      body.newClassSectionId,
      body.fromClassSectionId,
      body.toClassSectionId,
      ...items.map((item) => field(item, 'class_section_id')),
    ].flatMap(uuid);

    const [enrollmentsOk, studentsOk, sectionsOk] = await Promise.all([
      this.allEnrollmentsInScope(req, tenantId, enrollmentIds).then(
        (ok) => ok || this.membershipWithdrawalInScope(context, req, tenantId),
      ),
      this.allStudentsInScope(req, tenantId, studentIds),
      this.allSectionsInScope(req, tenantId, sectionIds),
    ]);
    if (enrollmentsOk && studentsOk && sectionsOk) return true;
    this.logger.warn(
      'School-scope denial: enrollment write not in caller scope',
    );
    throw new NotFoundException('Enrollment target not found');
  }

  private async allEnrollmentsInScope(
    req: WriteRequest,
    tenantId: string,
    ids: string[],
  ) {
    const wanted = [...new Set(ids)];
    if (wanted.length === 0) return true;
    const where = {
      id: { in: wanted },
      tenant_id: tenantId,
      deleted_at: null,
      students: {
        is: {
          tenant_id: tenantId,
          deleted_at: null,
          ...requiredOrganizationRecordScopeWhere(requestSchoolScope(req)),
        },
      },
    };
    if (!holdsTeacherBoundRow(req)) {
      const found = await this.prisma.student_enrollments.count({ where });
      return found === wanted.length;
    }
    const rows = await this.prisma.student_enrollments.findMany({
      where,
      take: wanted.length,
      select: { students: { select: { id: true, organization_id: true } } },
    });
    const students = rows.flatMap((row) =>
      row.students ? [row.students] : [],
    );
    return (
      students.length === wanted.length &&
      (await teachingRelationshipHolds(this.prisma, req, tenantId, students))
    );
  }

  /**
   * Feature 96 FR-016: the withdraw route's `:id` may name a membership. Same
   * tenant and school predicates, then the same learner scope (and teaching
   * relationship) a legacy id must satisfy. No other route admits one.
   */
  private async membershipWithdrawalInScope(
    context: ExecutionContext,
    req: WriteRequest,
    tenantId: string,
  ) {
    const [id] = uuid(req.params?.id);
    if (!id || !hasMembershipStore(this.prisma)) return false;
    if (context.getHandler().name !== 'withdraw') return false;
    const target = await findMembershipTarget(
      this.prisma,
      tenantId,
      requestSchoolScope(req),
      id,
    );
    return (
      target !== null &&
      this.allStudentsInScope(req, tenantId, [target.learnerId])
    );
  }

  private async allStudentsInScope(
    req: WriteRequest,
    tenantId: string,
    ids: string[],
  ) {
    const wanted = [...new Set(ids)];
    if (wanted.length === 0) return true;
    const where = {
      id: { in: wanted },
      tenant_id: tenantId,
      deleted_at: null,
      ...requiredOrganizationRecordScopeWhere(requestSchoolScope(req)),
    };
    if (!holdsTeacherBoundRow(req)) {
      const found = await this.prisma.students.count({ where });
      return found === wanted.length;
    }
    const students = await this.prisma.students.findMany({
      where,
      take: wanted.length,
      select: { id: true, organization_id: true },
    });
    return (
      students.length === wanted.length &&
      (await teachingRelationshipHolds(this.prisma, req, tenantId, students))
    );
  }

  private async allSectionsInScope(
    req: WriteRequest,
    tenantId: string,
    ids: string[],
  ) {
    const wanted = [...new Set(ids)];
    if (wanted.length === 0) return true;
    const where = {
      id: { in: wanted },
      tenant_id: tenantId,
      ...classSectionOrganizationWhere(tenantId, requestSchoolScope(req)),
    };
    if (!holdsTeacherBoundRow(req)) {
      const found = await this.prisma.class_sections.count({ where });
      return found === wanted.length;
    }
    const sections = await this.prisma.class_sections.findMany({
      where,
      take: wanted.length,
      select: {
        id: true,
        classes: { select: { tenant_id: true, organization_id: true } },
      },
    });
    return (
      sections.length === wanted.length &&
      (await sectionsTeachingRelationshipHolds(
        this.prisma,
        req,
        tenantId,
        sections,
      ))
    );
  }
}
