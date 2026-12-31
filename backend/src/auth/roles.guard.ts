import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  PLATFORM_GRANT_ONLY,
  ROLES_KEY,
  TENANT_OWNER_ONLY,
} from './roles.decorator';
import { PrismaTenantOwnerRecords } from './role-grants/tenant-owner-records.store';
import { requestGrantPrincipalId } from '../common/request-identity';
import { holdsLivePlatformOperator } from './role-grants/role-grant.resolver';
import { SKIP_ROLES_KEY } from './skip-roles.decorator';
import { IS_PUBLIC_KEY } from './public.decorator';
import {
  admitByNamedGrant,
  NAMED_GRANT_ADMITS_KEY,
} from './named-grant-admits.helper';
import { type AppRole, normalizeRole } from './app-roles';
import { PrismaService } from '../prisma/prisma.service';
import { authzDenialLogLine } from './authz-denial-log.helper';
import { AuthenticatedRequest } from './authenticated-request.interface';
import {
  type ActorOrganizationScope,
  type ActorRoleRow,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import {
  CROSS_TENANT_RESOURCE_TARGET_KEY,
  type CrossTenantResourceTargetMetadata,
} from './cross-tenant-resource-target.decorator';
import { RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY } from './relationship-authorized-organization.decorator';
import type { RelationshipReadAudience } from '../common/guards/relationship-read-purposes.decorator';
import {
  type RequestAuthorizationSnapshot,
  assertSnapshotCoversNamedOrganizations,
  attachAuthorizationSnapshot,
  authorizeRoleRows,
  buildRequestAuthorizationSnapshot,
  crossTenantTargetProven,
  getNamedOrganizationIds,
  getSuppliedTenantClaim,
  isDeclaredResourceTarget,
  opaqueRef,
  snapshotAdmitsRoute,
} from './authorization-snapshot.helper';
import {
  principalLivenessFailure,
  type RequestAuthorizationSnapshot as PrincipalSnapshot,
  requestAuthorizationSnapshot,
  SnapshotUnavailableError,
} from './request-authorization-snapshot.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { admitOnRoleRefusal } from './role-grants/route-admission.helper';
import {
  admitBySchoolGrant,
  SCHOOL_GRANT_DOOR_KEY,
} from './role-grants/school-grant-door.helper';

/**
 * BP-ERROR-CONTRACT-001 (feature 25 FR-002/FR-004): a role refusal carries
 * the registered OPERATION.NOT_PERMITTED (403), the code capability guards
 * answer, instead of the unregistered FORBIDDEN status fallback. Same status,
 * same message, no details: it reveals nothing about any resource.
 */
function roleRefusal(message: string): ForbiddenException {
  return new ForbiddenException({
    statusCode: 403,
    error: 'Forbidden',
    code: ErrorCode.OPERATION_NOT_PERMITTED,
    message,
  });
}

/**
 * Request fields the guard attaches. Declared here (not on
 * AuthenticatedRequest) so handlers that need the ORGANIZATION a capability
 * came from can opt into the richer type.
 */
export interface RoleScopedRequest extends AuthenticatedRequest {
  tenantId?: string;
  userRoles?: AppRole[];
  authorizedRoles?: AppRole[];
  /** Every (role, organization) pair the caller holds in this tenant. */
  roleRows?: ActorRoleRow[];
  /** Assigned rows whose own role authorizes this route. */
  authorizedRoleRows?: ActorRoleRow[];
  /** Set only when a named grant, not a label, admitted (Feature 30 FR-073). */
  namedGrantAdmitted?: boolean;
  /** The schools the route-authorizing rows grant authority in. */
  organizationScope?: ActorOrganizationScope;
  /** FR-095/096: set only when a school grant, not a role label, admitted. */
  schoolGrantSchool?: string;
  /**
   * Feature 21 FR-021 (P3 matrix P-02): what admitted a purpose-bound finance
   * read (`guardian`, `payer` or the learner's own `self` record). Absent on
   * every route that did not opt in, which keeps the legacy behaviour.
   */
  relationshipReadAudience?: RelationshipReadAudience;
  /**
   * For a `payer` audience only: the exact invoice ids of that payer's
   * delegated obligations for this learner. Consumers must drop every other
   * row; an empty list means nothing is delegated.
   */
  relationshipReadInvoiceIds?: string[];
  /** FR-008: the one frozen per-request authorization snapshot (read-only). */
  readonly authorizationSnapshot?: RequestAuthorizationSnapshot;
}

/**
 * Guard that checks if the authenticated user has the required roles
 * WITH TENANT ISOLATION and ROLE NORMALIZATION.
 *
 * This guard should be used after SupabaseGuard to ensure user is authenticated.
 * FR-014: it reads the caller's live user_roles rows (WITHIN their tenant)
 * from the request's immutable authorization snapshot; it issues no role read
 * of its own and never trusts a token role label.
 *
 * ROLE NORMALIZATION:
 * - Converts legacy role names to canonical forms (e.g., school_admin -> admin)
 * - Handles case-insensitive role matching
 *
 * SECURITY: Roles are only valid within the user's assigned tenant(s).
 *
 * @example
 * @UseGuards(SupabaseGuard, RolesGuard)
 * @Roles(UserRole.ADMIN, UserRole.TEACHER)
 * async getStudents() { ... }
 */
@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger(RolesGuard.name);

  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // FR-018b: an explicit grant-only handler never consults labels or the
    // school fallback. Refuse support and tenant sessions before store access.
    const handler = context.getHandler();
    if (
      typeof handler === 'function' &&
      Reflect.getOwnMetadata(TENANT_OWNER_ONLY, handler) === true
    ) {
      const req = context
        .switchToHttp()
        .getRequest<RoleScopedRequest & { params: { tenantId?: string } }>();
      const principal = requestGrantPrincipalId(req);
      const tenant = req.user.tenant_id;
      if (
        !tenant ||
        tenant !== req.params.tenantId ||
        (await new PrismaTenantOwnerRecords(this.prisma).ownerOf(tenant))
          ?.ownerPersonId !== principal
      ) {
        this.logger.warn('Recorded tenant owner required');
        throw new ForbiddenException('Recorded tenant owner required');
      }
      return true;
    }
    if (
      typeof handler === 'function' &&
      Reflect.getOwnMetadata(PLATFORM_GRANT_ONLY, handler) === true
    ) {
      const req = context.switchToHttp().getRequest<RoleScopedRequest>();
      const principal = requestGrantPrincipalId(req);
      if (
        req.user.tenant_id != null ||
        !(await holdsLivePlatformOperator(this.prisma, principal))
      ) {
        this.logger.warn('Platform operator grant required');
        throw new ForbiddenException('Platform operator grant required');
      }
      return true;
    }
    try {
      return await this.admitByRole(context);
    } catch (error) {
      // FR-072c: only a route that declares a capability has a second door.
      const capability = this.reflector.getAllAndOverride<string>(
        SCHOOL_GRANT_DOOR_KEY,
        [context.getHandler(), context.getClass()],
      );
      if (!capability || !(error instanceof ForbiddenException)) throw error;
      if (await this.admitByGrant(context, capability)) return true;
      throw error;
    }
  }

  private async admitByGrant(
    context: ExecutionContext,
    capability: string,
  ): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const userId = request.user?.sub ?? request.user?.userId;
    if (!userId) return false;
    // The same live snapshot and liveness rule as the role door.
    const snapshot = await this.snapshotFor(request, userId);
    if (!snapshot.principalTenantId) return false;
    return admitBySchoolGrant(
      this.prisma,
      request,
      {
        tenantId: snapshot.principalTenantId,
        capability,
        secondFactorVerified: snapshot.mfa.sessionProven === true,
        relationshipAuthorizedParams:
          this.reflector.getAllAndOverride<string[]>(
            RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY,
            [context.getHandler(), context.getClass()],
          ) ?? [],
      },
      this.logger,
    );
  }

  private async admitByRole(context: ExecutionContext): Promise<boolean> {
    // Check if roles should be skipped for this endpoint (but auth is still required)
    const skipRoles = this.reflector.getAllAndOverride<boolean>(
      SKIP_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (skipRoles) {
      // @SkipRoles() is set - allow access without checking roles
      // User still needs to be authenticated (handled by SupabaseGuard)
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<AppRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // SECURITY: Fail closed when no roles are declared. A route without
    // @Roles() (BFLA-by-omission) must NOT silently fall through to any
    // authenticated user. The only ways to legitimately skip role checks are
    // @SkipRoles() (handled above — auth still required) or @Public() (auth
    // skipped entirely by SupabaseGuard). Anything else is denied.
    if (!requiredRoles || requiredRoles.length === 0) {
      const isPublic = this.reflector.getAllAndOverride<boolean>(
        IS_PUBLIC_KEY,
        [context.getHandler(), context.getClass()],
      );

      if (isPublic) {
        return true;
      }

      this.logger.warn(
        'Access denied: route has no @Roles() and is not @Public/@SkipRoles',
      );
      throw new ForbiddenException(
        'This endpoint has no role policy configured',
      );
    }

    const request = context.switchToHttp().getRequest<RoleScopedRequest>();
    const user = request.user;

    // User ID can be in 'sub' (JWT standard) or 'userId' (our alias)
    const userId = user?.sub ?? user?.userId;

    if (!user || !userId) {
      throw new UnauthorizedException('User not authenticated');
    }

    // FR-014: every authority input below comes from the request's ONE
    // immutable snapshot of live state, taken from the authenticated subject.
    // Token role labels and cached request fields are never read.
    const principalSnapshot = await this.snapshotFor(request, userId);
    // The trusted tenant context is the live profile tenant in the snapshot
    // (the same value SupabaseStrategy publishes as user.tenant_id).
    const jwtTenantId = principalSnapshot.principalTenantId ?? undefined;
    // Read any client-supplied tenant_id (header/query/body) for spoof
    // detection ONLY. It is never used to derive the effective tenant.
    const tenantClaim = getSuppliedTenantClaim(request);
    const requestTenantId = tenantClaim?.value;
    const targetMetadata =
      this.reflector.getAllAndOverride<CrossTenantResourceTargetMetadata>(
        CROSS_TENANT_RESOURCE_TARGET_KEY,
        [context.getHandler(), context.getClass()],
      );
    const declaredResourceTarget =
      tenantClaim !== undefined &&
      isDeclaredResourceTarget(tenantClaim, targetMetadata);
    const tenantMismatch = !!requestTenantId && requestTenantId !== jwtTenantId;

    // SECURITY: Prevent tenant spoofing. Only a field explicitly documented
    // as a cross-tenant RESOURCE target may defer this check; the exception is
    // proven against a global platform role below. Headers never qualify.
    if (tenantMismatch && !declaredResourceTarget) {
      this.logger.warn(
        `Tenant context mismatch: principal=${opaqueRef(userId)}, source=${tenantClaim?.source}`,
      );
      throw new ForbiddenException('Tenant context mismatch');
    }

    // Derive the effective tenant STRICTLY from the JWT. Never fall back to a
    // client-supplied value.
    const tenantId = jwtTenantId;

    // Asked only where the role gate would refuse (feature 30 FR-075a, FR-095); every
    // check above still applies.
    const admittedOtherwise = () =>
      admitOnRoleRefusal(
        { reflector: this.reflector, prisma: this.prisma },
        context,
        request,
        { userId, tenantId: tenantMismatch ? undefined : tenantId },
      );

    // INV-TENANCY-002: the snapshot keeps the SCHOOL each capability comes
    // from, not just the role (rows read with distinct role+organization_id in
    // the principal tenant only; a tenant-less profile may use only an
    // explicitly GLOBAL role, never a planted tenant row).
    const userRoles = principalSnapshot.roleRows;

    // The diagnostic "any roles in this tenant" lookup used the same tenant
    // predicate as the role read, so an empty snapshot row set is exactly the
    // "no roles assigned" outcome; no second, cross-tenant read is issued.
    // Feature 30 FR-073: a route that opts in reads the named grant, and only
    // after the labels have refused.
    const byGrant = () =>
      admitByNamedGrant(
        this.prisma,
        request,
        {
          capability: this.reflector.getAllAndOverride<string>(
            NAMED_GRANT_ADMITS_KEY,
            [context.getHandler(), context.getClass()],
          ),
          tenantId,
          actorId: userId,
          labels: userRoles,
        },
        this.logger,
      );
    if (userRoles.length === 0) {
      if ((await byGrant()) || (await admittedOtherwise())) return true;
      throw roleRefusal('No roles assigned to this user');
    }

    // NORMALIZE roles from database to canonical form (school_admin -> admin).
    const normalizedUserRoles: AppRole[] = userRoles
      .map((ur) => normalizeRole(ur.role))
      .filter((r): r is AppRole => r !== null);
    if (tenantId) request.tenantId = tenantId;

    // INV-TENANCY-002: publish every assigned (role, school) pair. userRoles
    // stays the ASSIGNED set (no implied roles) for per-role policy tables.
    const roleRows: ActorRoleRow[] = userRoles.map((ur) => ({
      role: normalizeRole(ur.role) ?? ur.role,
      organization_id: ur.organization_id ?? null,
    }));
    request.roleRows = roleRows;
    request.userRoles = normalizedUserRoles;

    // Authorize EACH database row independently: implications widen a row's
    // capabilities but authority stays paired with that row's organization.
    const { authorizedRoleRows, authorizedRoles } = authorizeRoleRows(
      roleRows,
      requiredRoles,
    );
    request.authorizedRoleRows = authorizedRoleRows;
    request.authorizedRoles = authorizedRoles;

    // FR-008 / FR-009: ONE frozen per-request snapshot from the live rows just
    // read. Rank, JWT role claims, request.userRoles from an earlier pass and
    // navigation are not inputs; it is rebuilt (never reused) every request.
    const now = new Date();
    const relationshipAuthorizedParams =
      this.reflector.getAllAndOverride<string[]>(
        RELATIONSHIP_AUTHORIZED_ORGANIZATION_PARAMS_KEY,
        [context.getHandler(), context.getClass()],
      ) ?? [];
    const snapshot = buildRequestAuthorizationSnapshot({
      principalId: userId,
      sessionId: user.sessionId,
      tenantId,
      authorizedRoleRows,
      requiredRoles,
      tenantClaim,
      declaredCrossTenantTarget: declaredResourceTarget,
      namedOrganizationIds: getNamedOrganizationIds(
        request,
        relationshipAuthorizedParams,
      ),
      now,
    });
    attachAuthorizationSnapshot(request, snapshot);

    // Fail BEFORE resolving a named organization. A tenant request is admitted
    // only by a live snapshot grant; a tenantless request only by a GLOBAL row.
    const admitted = tenantId
      ? snapshotAdmitsRoute(snapshot, now)
      : authorizedRoleRows.length > 0;
    if (!admitted) {
      if ((await byGrant()) || (await admittedOtherwise())) return true;
      // INV-SEC-005 (feature 34): one denial line, route template + reason + request id only.
      this.logger.warn(authzDenialLogLine(request, 'ROLE_INSUFFICIENT'));
      throw roleRefusal(
        `Insufficient permissions. Required: ${requiredRoles.join(' or ')}`,
      );
    }

    // A documented resource target is exempted only after proving a
    // canonical, NULL-tenant global PLATFORM_ADMIN row on a PLATFORM_ADMIN route.
    if (
      tenantMismatch &&
      declaredResourceTarget &&
      !crossTenantTargetProven(jwtTenantId, requiredRoles, authorizedRoleRows)
    ) {
      this.logger.warn(
        `Cross-tenant resource target denied: principal=${opaqueRef(userId)}`,
      );
      throw new ForbiddenException('Tenant context mismatch');
    }

    // Enforce any school named by the request against the snapshot grants of
    // only the rows that authorized THIS route.
    request.organizationScope = scopeFromRoleRows(authorizedRoleRows);
    await assertSnapshotCoversNamedOrganizations(
      this.prisma,
      snapshot,
      now,
      this.logger,
    );

    return true;
  }

  /**
   * FR-014: THE request snapshot for the authenticated subject. Missing,
   * failed or foreign-subject snapshots deny (fail closed); a disabled
   * profile, revoked session or inactive tenant is refused with the same 401
   * the authentication boundary answers, so every guard sees one state.
   */
  private async snapshotFor(
    request: RoleScopedRequest,
    userId: string,
  ): Promise<PrincipalSnapshot> {
    let snapshot: PrincipalSnapshot | null;
    try {
      snapshot = await requestAuthorizationSnapshot(this.prisma, request);
    } catch (error) {
      if (!(error instanceof SnapshotUnavailableError)) throw error;
      if (error.reason === 'subject_mismatch') {
        this.logger.warn(
          'Access denied: authorization snapshot subject mismatch',
        );
        throw new ForbiddenException('Unable to verify permissions');
      }
      this.logger.error(
        `Role authorization snapshot unavailable: ${error.reason}`,
      );
      throw new ServiceUnavailableException({
        statusCode: 503,
        error: 'Service Unavailable',
        code: 'AUTHORIZATION_UNAVAILABLE',
        message: 'Unable to verify permissions. Please try again.',
      });
    }
    // Impersonation (absent in release 1, FR-016) would make the effective
    // user differ from the authenticated subject; that is denied, never
    // resolved by reading a second subject's authority.
    if (!snapshot || snapshot.subjectId !== userId) {
      this.logger.warn(
        'Access denied: authorization snapshot subject mismatch',
      );
      throw new ForbiddenException('Unable to verify permissions');
    }
    const failure = principalLivenessFailure(snapshot);
    if (failure) {
      this.logger.warn(`Access denied: principal not live (${failure})`);
      throw new UnauthorizedException(
        failure === 'session_revoked'
          ? 'This session has been signed out. Please sign in again.'
          : failure === 'tenant_inactive'
            ? 'This organisation is no longer active. Please contact support.'
            : 'Account is not active. Please contact your administrator.',
      );
    }
    return snapshot;
  }
}
