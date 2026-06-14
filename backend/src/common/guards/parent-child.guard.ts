import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ROLE_HIERARCHY, type AppRole } from '../../auth/app-roles';

/**
 * ParentChildGuard
 *
 * Prevents parents from accessing student data for children they are not linked to.
 *
 * How it works:
 * 1. Extracts studentId from route params (`:studentId` or `:id`)
 * 2. Extracts the userId from the JWT (req.user.sub)
 * 3. Checks userRoles (attached by RolesGuard)
 * 4. If the user is a STUDENT accessing their OWN record (the students row
 *    whose id == studentId has profile_id == req.user.sub), allow access
 * 5. Else if the user has 'parent' role (and no staff role), verifies the parent
 *    is linked to the student via guardians + student_guardians tables
 * 6. If neither self nor linked, throws ForbiddenException
 * 7. Staff roles (admin, teacher, principal, etc.) are allowed through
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

    const userRoles = (request.userRoles ?? []) as string[];

    // If user has any staff role (hierarchy level < 80), allow access.
    // Only restrict parent and student roles.
    const isParentOnly = this.isParentOrStudentOnly(userRoles);
    if (!isParentOnly) {
      return true;
    }

    // Extract studentId from request
    const studentId = this.extractStudentId(request);
    if (!studentId) {
      // No studentId in the request -- nothing to guard.
      // The endpoint either doesn't need this check or the ID is elsewhere.
      return true;
    }

    const tenantId = user.tenant_id;

    // A student may always read their OWN record: the students row whose
    // id == studentId must be owned by this auth user (profile_id == sub).
    const isSelf = await this.isStudentSelf(user.sub, studentId, tenantId);
    if (isSelf) {
      return true;
    }

    // Check if this parent/user is linked to the student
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

    return true;
  }

  /**
   * Check if the user only has parent/student roles (no staff roles).
   * A user with BOTH parent and admin roles should be treated as staff.
   */
  private isParentOrStudentOnly(roles: string[]): boolean {
    if (roles.length === 0) return false;

    return roles.every((role) => {
      const level = ROLE_HIERARCHY[role];
      // Parent = 80, Student = 100. Staff roles are < 80.
      return level !== undefined && level >= 80;
    });
  }

  /**
   * Extract studentId from various request locations.
   */
  private extractStudentId(request: {
    params?: Record<string, string>;
    query?: Record<string, string>;
    body?: Record<string, unknown>;
  }): string | undefined {
    // Route params: :studentId or :id
    const paramStudentId = request.params?.studentId ?? request.params?.id;
    if (paramStudentId) return paramStudentId;

    // Query string: ?studentId=... (camelCase) or ?student_id=... (snake_case).
    // The portal/dart-sdk wire snake_case on some per-student reads, so the
    // guard must read both spellings or it would silently no-op on those routes.
    const queryStudentId =
      request.query?.studentId ?? request.query?.student_id;
    if (queryStudentId) return queryStudentId;

    // Request body: { student_id: ... } or { studentId: ... }
    const body = request.body;
    if (body) {
      const bodyStudentId =
        (body.student_id as string | undefined) ??
        (body.studentId as string | undefined);
      if (bodyStudentId) return bodyStudentId;
    }

    return undefined;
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
        ...(tenantId ? { tenant_id: tenantId } : {}),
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
   */
  async isParentLinkedToStudent(
    userId: string,
    studentId: string,
    tenantId?: string,
  ): Promise<boolean> {
    const whereClause: {
      user_id: string;
      student_guardians: { some: { student_id: string; tenant_id?: string } };
      tenant_id?: string;
    } = {
      user_id: userId,
      student_guardians: {
        some: {
          student_id: studentId,
        },
      },
    };

    // Add tenant scoping if available
    if (tenantId) {
      whereClause.tenant_id = tenantId;
      whereClause.student_guardians.some.tenant_id = tenantId;
    }

    const guardian = await this.prisma.guardians.findFirst({
      where: whereClause,
      select: { id: true },
    });

    return guardian !== null;
  }
}

/**
 * Standalone helper function for use in services where a guard is not suitable.
 * Validates that a parent user is linked to the given student.
 *
 * @throws ForbiddenException if the parent is not linked to the student
 */
export async function validateParentChildAccess(
  prisma: PrismaService,
  userId: string,
  studentId: string,
  userRoles: string[],
  tenantId?: string,
): Promise<void> {
  // If user has any staff role (level < 80), allow access
  const isParentOnly = userRoles.every((role) => {
    const level = ROLE_HIERARCHY[role];
    return level !== undefined && level >= 80;
  });

  if (!isParentOnly || userRoles.length === 0) {
    return; // Staff can access any student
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
      ...(tenantId ? { tenant_id: tenantId } : {}),
    },
    select: { id: true },
  });
  if (selfStudent) {
    return; // student accessing own record
  }

  const guardian = await prisma.guardians.findFirst({
    where: {
      user_id: userId,
      ...(tenantId ? { tenant_id: tenantId } : {}),
      student_guardians: {
        some: {
          student_id: studentId,
          ...(tenantId ? { tenant_id: tenantId } : {}),
        },
      },
    },
    select: { id: true },
  });

  if (!guardian) {
    throw new ForbiddenException(
      "You can only access your own children's data",
    );
  }
}
