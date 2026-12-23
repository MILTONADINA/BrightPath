import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Logger,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { studentIdsOf, zeroRoleStaffProof } from './zero-role-staff-proof';
import { isImpersonatedRequest } from '../request-identity';
import { PrismaService } from '../../prisma/prisma.service';
import { type AppRole } from '../../auth/app-roles';
import { LEARNER_ROLES } from '../../auth/role-sets';
import {
  GUARDIAN_PATH_PROJECTION,
  learnerPathAllowed,
} from '../../identity/learner-relationship-path-narrowing.helper';
import { identityRelationshipsEnabled } from '../../identity/learner-relationship-live-set.helper';
import {
  RELATIONSHIP_READ_PURPOSES_KEY,
  type RelationshipReadAudience,
  type RelationshipReadPurpose,
} from './relationship-read-purposes.decorator';
import {
  decideRelationshipRead,
  payerDelegatedInvoiceIds,
} from './relationship-read-decision.helper';

/**
 * FR-012/FR-017/FR-018 (P3 matrix G-05, R6): the learner's own leaf school,
 * inside the tenant. Null when the learner is absent, foreign or soft-deleted;
 * the live-path decision below then denies instead of widening to every school
 * of the tenant (a sibling leaf must never stand in for the learner's school).
 */
async function learnerSchoolId(
  prisma: Pick<PrismaService, 'students'>,
  studentId: string,
  tenantId: string,
): Promise<string | null> {
  const learner = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  return learner?.organization_id ?? null;
}

/**
 * FR-012/FR-017/FR-018 (G-05, R6): with identity.relationships ON the request is
 * decided by the LIVE guardian-purpose relationship for THIS learner in the
 * learner's own school — never by the legacy student_guardians link. A revoked,
 * disputed, expired or narrowed-out relationship therefore denies even while an
 * old link survives, and a live relationship admits without any legacy link. An
 * emergency-contact, payer, sponsor, pickup or communication purpose never
 * satisfies it. Flag OFF: true (the legacy decision the caller made stands).
 */
async function liveGuardianPath(
  prisma: Pick<
    PrismaService,
    'students' | 'guardians' | 'learner_relationships' | 'organizations'
  >,
  userId: string,
  studentId: string,
  tenantId: string,
): Promise<boolean> {
  if (!identityRelationshipsEnabled()) return true;
  const organizationId = await learnerSchoolId(prisma, studentId, tenantId);
  if (!organizationId) return false;
  return learnerPathAllowed(
    prisma,
    tenantId,
    [organizationId],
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
 * 5. Else if the user has 'parent' role (and no authorized staff role), admits on
 *    the LIVE learner_relationships guardian purpose for this learner in its own
 *    school (flag identity.relationships ON, FR-012) or, with the flag OFF, on
 *    the legacy guardians + student_guardians link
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

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly reflector?: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      user?: { sub: string; tenant_id?: string };
      userRoles?: AppRole[];
      authorizedRoles?: AppRole[];
      params?: Record<string, string>;
      query?: Record<string, string>;
      body?: Record<string, unknown>;
      relationshipReadAudience?: RelationshipReadAudience;
      relationshipReadInvoiceIds?: string[];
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

    // Feature 21 FR-009.a: no role is not staff. Only proven staff pass.
    if (userRoles.length === 0) {
      // Support acting as someone never passes by that person's membership.
      const proven =
        !isImpersonatedRequest(request) &&
        (await zeroRoleStaffProof(
          this.prisma,
          { tenantId: user.tenant_id, userId: user.sub },
          studentIdsOf(request),
        ));
      if (proven) return true;
      this.logger.warn(
        'Parent-child access denied: no role and no staff proof',
      );
      throw new ForbiddenException(
        "You can only access your own children's data",
      );
    }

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
    const studentIds = studentIdsOf(request);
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

    // Feature 21 FR-012/FR-021 (P3 matrix P-02): a route that declares the
    // relationship purposes it accepts is decided by the live purpose set, so
    // a payer who is not a guardian can read (and settle) only its delegated
    // obligations, and a guardian keeps the learner summary it already had.
    // No declaration => the legacy guardian-link path below is unchanged.
    const purposes = this.reflector?.getAllAndOverride<
      RelationshipReadPurpose[]
    >(RELATIONSHIP_READ_PURPOSES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (purposes && purposes.length > 0) {
      await this.authorizeRelationshipRead(
        request,
        user.sub,
        tenantId,
        studentIds,
        purposes,
      );
      return true;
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
   * Purpose-bound admission for a finance read route (FR-021, US-21.9). The
   * learner record, the tenant and the leaf school all come from the server; a
   * live relationship purpose admits the request and, for `payer`, attaches
   * exactly the delegated invoice ids so the read can drop every other row.
   */
  private async authorizeRelationshipRead(
    request: {
      relationshipReadAudience?: RelationshipReadAudience;
      relationshipReadInvoiceIds?: string[];
    },
    userId: string,
    tenantId: string,
    studentIds: string[],
    purposes: RelationshipReadPurpose[],
  ): Promise<void> {
    // These reads address one learner record. More than one candidate id has no
    // single audience, so it is refused rather than widened.
    if (studentIds.length !== 1) {
      this.logger.warn('Relationship read denied: ambiguous learner target');
      throw new ForbiddenException(
        "You can only access your own children's data",
      );
    }
    const studentId = studentIds[0];
    const decision = await decideRelationshipRead(this.prisma, {
      userId,
      tenantId,
      studentId,
      purposes,
    });
    if (!decision.audience) {
      this.logger.warn(
        'Relationship read denied: no live purpose for the requested learner',
      );
      throw new ForbiddenException(
        "You can only access your own children's data",
      );
    }
    request.relationshipReadAudience = decision.audience;
    if (decision.audience === 'payer') {
      request.relationshipReadInvoiceIds = await payerDelegatedInvoiceIds(
        this.prisma,
        {
          tenantId,
          userId,
          organizationId: decision.organizationId,
        },
      );
    }
  }

  /**
   * Check if the user only has parent/student roles (no staff roles).
   * A user with BOTH parent and admin roles should be treated as staff.
   */
  private isParentOrStudentOnly(roles: string[]): boolean {
    // No roles never reaches here as staff: see the FR-009.a check above.
    if (roles.length === 0) return false;

    return roles.every((role) => LEARNER_ROLES.has(role));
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
   * Check if a user (by user_id) is admitted to a student's record.
   *
   * Flag `identity.relationships` OFF (default): the legacy chain decides —
   *   users.id -> guardians.user_id -> student_guardians.guardian_id -> student_guardians.student_id
   *
   * Flag ON (FR-012, P3 matrix G-05 and R6): the LIVE relationship decides. A
   * legacy student_guardians link on its own never admits (so revoking, disputing
   * or narrowing a relationship ends access to a learner whose old link survives)
   * and a live guardian relationship never needs one.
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

    // The legacy read stays unconditional and tenant-scoped (INV-TENANCY-012):
    // with the flag OFF it is the decision, and with it ON it can never widen
    // the answer because the live path below is the only thing that admits.
    const guardian = await this.prisma.guardians.findFirst({
      where: whereClause,
      select: { id: true },
    });

    if (!identityRelationshipsEnabled()) return guardian !== null;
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
  // FR-009.a: no role is not staff. A service cannot see an impersonated
  // session, so it does not admit by the grant store; only a guard does.
  if (userRoles.length === 0) {
    throw new ForbiddenException(
      "You can only access your own children's data",
    );
  }

  // If user has any staff role (not in LEARNER_ROLES), allow access
  if (!userRoles.every((role) => LEARNER_ROLES.has(role))) {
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

  // FR-012 (P3 matrix G-05, R6): with identity.relationships ON the live
  // relationship is the whole decision, exactly as in ParentChildGuard — a
  // surviving legacy link never admits a revoked relationship, and a live
  // relationship never needs the legacy link.
  if (identityRelationshipsEnabled()) {
    if (!(await liveGuardianPath(prisma, userId, studentId, tenantId))) {
      throw new ForbiddenException(
        "You can only access your own children's data",
      );
    }
    return;
  }

  if (!guardian) {
    throw new ForbiddenException(
      "You can only access your own children's data",
    );
  }
}
