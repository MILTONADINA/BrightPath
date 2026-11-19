import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { type AppRole } from '../../auth/app-roles';
import { LEARNER_ROLES } from '../../auth/role-sets';
import {
  GUARDIAN_PATH_PROJECTION,
  learnerPathAllowed,
} from '../../identity/learner-relationship-path-narrowing.helper';

/**
 * FR-012/FR-017/FR-018: a legacy guardian link is necessary but, with
 * identity.relationships ON, not sufficient — the caller must also hold a live
 * guardian-purpose relationship for THIS learner. An emergency-contact,
 * payer or sponsor relationship never satisfies it. Flag OFF: true.
 */
function liveGuardianPath(
  prisma: Pick<
    PrismaService,
    'guardians' | 'learner_relationships' | 'organizations'
  >,
  userId: string,
  studentId: string,
  tenantId: string,
): Promise<boolean> {
  return learnerPathAllowed(
    prisma,
    tenantId,
    undefined,
    userId,
    studentId,
    GUARDIAN_PATH_PROJECTION,
  );
}

/**
 * ParentChildGuard
 *
 * Prevents parents from accessing student data for children they are not linked to.
 *
 * How it works:
 * 1. Extracts studentId from route params (`:studentId` or `:id`)
 * 2. Extracts the userId from the JWT (req.user.sub)
 * 3. Checks roles that matched this route (attached by RolesGuard)
 * 4. If the user is a STUDENT accessing their OWN record (the students row
 *    whose id == studentId has profile_id == req.user.sub), allow access
 * 5. Else if the user has 'parent' role (and no authorized staff role), verifies the parent
 *    is linked to the student via guardians + student_guardians tables
 * 6. If neither self nor linked, throws ForbiddenException
 * 7. Staff roles explicitly authorized for this route are allowed through
 *
 * Usage:
 * ```ts
 * @UseGuards(SupabaseGuard, RolesGuard, ParentChildGuard)
 * @Get('student/:studentId')
 * ```
 *
 * The guard looks for studentId in these locations (in order):
 * - req.params.studentId
 * - req.params.id (for routes like /students/:id)
 * - req.query.studentId or req.query.student_id (snake_case fallback)
 * - req.body.student_id or req.body.studentId
 */
@Injectable()
export class ParentChildGuard implements CanActivate {
  private readonly logger = new Logger(ParentChildGuard.name);

  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      user?: { sub: string; tenant_id?: string };
      userRoles?: AppRole[];
      authorizedRoles?: AppRole[];
      params?: Record<string, string>;
      query?: Record<string, string>;
      body?: Record<string, unknown>;
    }>();

    const user = request.user;
    if (!user?.sub) {
      // No user on request means SupabaseGuard hasn't run or failed.
      // Let other guards handle authentication.
      return true;
    }

    // RolesGuard keeps the complete set for controllers, but a secondary staff
    // role that this route does not accept cannot authorize an ownership
    // bypass. Fall back for direct/service-level uses where RolesGuard is not
    // in the execution chain.
    const userRoles = (request.authorizedRoles ??
      request.userRoles ??
      []) as string[];

    // If user has any staff role (hierarchy level < 80), allow access.
    // Only restrict parent and student roles.
    const isParentOnly = this.isParentOrStudentOnly(userRoles);
    if (!isParentOnly) {
      return true;
    }

    // Extract EVERY studentId candidate the request carries (params, query,
    // body). Validating only the highest-precedence one is exploitable: a
    // POST handler that reads body.studentId can be bypassed by ALSO sending
    // ?studentId=<my-own-child> — the guard would validate the query id (mine)
    // and wave through the body id (a victim's). So the caller must be
    // authorized for ALL distinct candidates; any unauthorized id => 403.
    const studentIds = this.extractStudentIds(request);
    if (studentIds.length === 0) {
      // No studentId in the request -- nothing to guard.
      // The endpoint either doesn't need this check or the ID is elsewhere.
      return true;
    }

    const tenantId = user.tenant_id;
    if (!tenantId) {
      // Fail closed: without a tenant the lookups below would match any tenant.
      throw new ForbiddenException(
        "You can only access your own children's data",
      );
    }

    for (const studentId of studentIds) {
      // A student may always act on their OWN record: the students row whose
      // id == studentId must be owned by this auth user (profile_id == sub).
      const isSelf = await this.isStudentSelf(user.sub, studentId, tenantId);
      if (isSelf) continue;

      // Otherwise the parent/user must be linked to the student.
      const isLinked = await this.isParentLinkedToStudent(
        user.sub,
        studentId,
        tenantId,
      );
      if (!isLinked) {
        this.logger.warn(
          `Parent-child access denied: user=${user.sub} attempted to access student=${studentId}`,
        );
        throw new ForbiddenException(
          "You can only access your own children's data",
        );
      }
    }

    return true;
  }

  /**
   * Check if the user only has parent/student roles (no staff roles).
   * A user with BOTH parent and admin roles should be treated as staff.
   */
  private isParentOrStudentOnly(roles: string[]): boolean {
    if (roles.length === 0) return false;

    return roles.every((role) => LEARNER_ROLES.has(role));
  }

  /**
   * Collect EVERY distinct studentId the request carries — route params
   * (:studentId or :id), query string (?studentId / ?student_id, camel + snake
   * because the portal/dart-sdk wire both), and body ({student_id}/{studentId}).
   * The caller must be authorized for all of them, so we can't stop at the
   * first source found (see canActivate).
   */
  private extractStudentIds(request: {
    params?: Record<string, string>;
    query?: Record<string, string>;
    body?: Record<string, unknown>;
  }): string[] {
    const ids = new Set<string>();
    const add = (v: unknown) => {
      if (typeof v === 'string' && v.length > 0) ids.add(v);
    };
    add(request.params?.studentId);
    add(request.params?.id);
    add(request.query?.studentId);
    add(request.query?.student_id);
    add(request.body?.student_id);
    add(request.body?.studentId);
    return [...ids];
  }

  /**
   * Check if the requesting auth user IS the student being requested.
   * A student's auth identity maps to its `students` row via
   * `students.profile_id` (== profiles.id == auth user id / req.user.sub).
   * Tenant-scoped when a tenant is present, so it cannot leak across tenants.
   */
  private async isStudentSelf(
    userId: string,
    studentId: string,
    tenantId?: string,
  ): Promise<boolean> {
    const student = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        profile_id: userId,
        tenant_id: tenantId,
      },
      select: { id: true },
    });
    return student !== null;
  }

  /**
   * Check if a user (by user_id) is linked to a student via
   * the guardians -> student_guardians relationship.
   *
   * The chain is:
   *   users.id -> guardians.user_id -> student_guardians.guardian_id -> student_guardians.student_id
   *
   * A tenant is REQUIRED: without it the lookups would match any tenant, so a
   * missing tenant is refused (INV-TENANCY-012) instead of widened to ''.
   */
  async isParentLinkedToStudent(
    userId: string,
    studentId: string,
    tenantId: string,
  ): Promise<boolean> {
    const whereClause: {
      user_id: string;
      student_guardians: { some: { student_id: string; tenant_id: string } };
      tenant_id: string;
    } = {
      user_id: userId,
      student_guardians: {
        some: {
          student_id: studentId,
          tenant_id: tenantId,
        },
      },
      tenant_id: tenantId,
    };

    const guardian = await this.prisma.guardians.findFirst({
      where: whereClause,
      select: { id: true },
    });

    if (guardian === null) return false;
    // INV-TENANCY-012: the live-path check always carries a real tenant.
    return liveGuardianPath(this.prisma, userId, studentId, tenantId);
  }
}

/**
 * Standalone helper function for use in services where a guard is not suitable.
 * Validates that a parent user is linked to the given student.
 *
 * @throws ForbiddenException if the parent is not linked to the student
 */
export async function validateParentChildAccess(
  prisma: Pick<
    PrismaService,
    'students' | 'guardians' | 'learner_relationships' | 'organizations'
  >,
  userId: string,
  studentId: string,
  userRoles: string[],
  tenantId?: string,
): Promise<void> {
  // If user has any staff role (not in LEARNER_ROLES), allow access
  const isParentOnly = userRoles.every((role) => LEARNER_ROLES.has(role));

  if (!isParentOnly || userRoles.length === 0) {
    return; // Staff can access any student
  }

  // Fail closed: a learner-only caller is decided by tenant-scoped rows, so an
  // empty tenant must never widen the lookups to every tenant.
  if (!tenantId) {
    throw new ForbiddenException(
      "You can only access your own children's data",
    );
  }

  // A STUDENT may always read their OWN record: the students row whose
  // id == studentId must be owned by this auth user (profile_id == userId).
  // Tenant-scoped when present so it cannot leak across tenants. Without this
  // self-check a legitimate student would be denied (a student is not a
  // guardian), and self-child endpoints that include the STUDENT role would
  // be unusable. Mirrors ParentChildGuard.isStudentSelf.
  const selfStudent = await prisma.students.findFirst({
    where: {
      id: studentId,
      profile_id: userId,
      tenant_id: tenantId,
    },
    select: { id: true },
  });
  if (selfStudent) {
    return; // student accessing own record
  }

  const guardian = await prisma.guardians.findFirst({
    where: {
      user_id: userId,
      tenant_id: tenantId,
      student_guardians: {
        some: {
          student_id: studentId,
          tenant_id: tenantId,
        },
      },
    },
    select: { id: true },
  });

  if (
    !guardian ||
    !(await liveGuardianPath(prisma, userId, studentId, tenantId))
  ) {
    throw new ForbiddenException(
      "You can only access your own children's data",
    );
  }
}
