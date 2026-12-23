import type { PrismaService } from '../prisma/prisma.service';
import { DISABLED_PROFILE_STATUSES } from './account-access-status';
import {
  withoutPlatformLabels,
  withoutUnprovenPlatformLabels,
} from './platform-operator-authority.helper';
import { principalHoldsMfaRequiredRole } from './role-grants/role-grant.resolver';
import {
  type Assurance,
  attachSnapshot,
  type AuthorizationSnapshot,
  type AuthorizationSources,
  buildAuthorizationSnapshot,
  readSnapshot,
} from '../auth-ceremonies/authorization-snapshot.helper';
import {
  AuthorizationSnapshotService,
  SNAPSHOT_USER_SELECT,
  snapshotRevokedFromRow,
  snapshotUserFromRow,
  tenantStateFromRow,
} from '../auth-ceremonies/authorization-snapshot.service';
import { verifyRequestBearer } from './supabase-token-verification.helper';
import { hasValidatedBffPrincipal } from './bff-request-intake.guard';
import * as sessionTracking from './session-tracking.helper';
import {
  loadSessionAssurance,
  type SessionElevation,
} from './mfa-session-proof.helper';
import { isTenantRowInactive } from './tenant-active.guard';
import { unverifiable } from '../common/guards/subscription-tenant-resolver';
import * as leaf from './leaf-school-resolution.helper';
import { assertProductionProviderSessionLiveBeforeScope } from './web-credentials/provider-session-liveness.helper';

/**
 * FR-014 (INV-TENANCY-001, ADR-006, INV-AUTHZ-022) — the ONE immutable
 * per-request authorization snapshot that every post-authentication guard
 * decision reads.
 *
 * Before this helper the global chain read live state guard by guard:
 * MustChangePasswordGuard read profiles, MfaPolicyGuard read profiles,
 * tenant_security_settings, user_mfa and user_sessions, SupabaseStrategy read
 * profiles, tenants and user_sessions, and RolesGuard read user_roles. A
 * suspension, role change or tenant flip landing between those reads let one
 * request decide on two different states. Now the first guard that needs
 * authority builds the snapshot lazily from the AUTHENTICATED subject (a
 * verified bearer, a validated BFF principal or the payload the strategy just
 * verified), deep-freezes it and attaches it under the same symbol the
 * feature-05 controllers read (AuthorizationSnapshotService.forRequest), so
 * there is exactly one snapshot per request for every consumer.
 *
 * Never read: token role labels (`role`, `app_metadata`, `user_metadata`),
 * cached `request.userRoles`, a client tenant/school header or body field.
 * The provider `role` claim is checked only by authentication
 * (`authenticated` vs `anon`) and never becomes authority.
 *
 * Fail closed: any read failure rejects with SnapshotUnavailableError, which
 * each guard maps to its existing 401/503 outcome; a snapshot taken for a
 * different subject, or a core-only snapshot without guard sections, is
 * refused rather than rebuilt.
 */

export { DISABLED_PROFILE_STATUSES };

export interface SnapshotRoleRow {
  readonly role: string;
  readonly organization_id: string | null;
}

/**
 * The provider factor that elevated THIS session (FR-004 / FR-014). Derived
 * only from the provider-owned elevation record; never from `user_mfa` or a
 * BrightPath-written legacy session proof (SECURITY_SPEC 1.6, BP-BLUEPRINT-0148).
 */
export interface SnapshotMfaFactor {
  readonly id: string;
  /** BFF principal epoch the elevation is bound to. */
  readonly version: number;
  /** Epoch ms of the provider-verified challenge; a number so the frozen snapshot holds no mutable Date. */
  readonly verifiedAtMs: number | null;
}

export interface RequestAuthorizationSnapshot extends AuthorizationSnapshot {
  readonly kind: 'request';
  readonly sessionId: string | null;
  readonly profile: {
    readonly found: boolean;
    readonly status: string | null;
    readonly tenantId: string | null;
    readonly organizationId: string | null;
    readonly mustChangePassword: boolean;
    readonly updatedAtMs: number | null;
  };
  /** Tenant of the live profile row (the trusted tenant context). */
  readonly principalTenantId: string | null;
  readonly tenantState: {
    readonly found: boolean;
    readonly status: string | null;
    readonly isActive: boolean | null;
    /** Same rule as assertTenantActive: missing row, is_active=false or terminal status. */
    readonly inactive: boolean;
  } | null;
  /**
   * Live user_roles rows in the principal tenant; never token labels, and no
   * platform label the principal has not earned (INV-AUTHZ-350).
   */
  readonly roleRows: readonly SnapshotRoleRow[];
  readonly mfa: {
    readonly requireMfa: boolean;
    /** Provider factor of the CURRENT session's live elevation; null when not elevated. */
    readonly factor: SnapshotMfaFactor | null;
    /** The CURRENT provider session holds a live provider-owned elevation (aal2). */
    readonly sessionProven: boolean;
    /** SEC-005 / F5: the provider holds at least one VERIFIED factor for the principal. */
    readonly hasVerifiedFactor: boolean;
    /** OWNER-IDENTITY-001: a current platform-operator or school-administrator role grant. */
    readonly grantRequiresMfa?: boolean;
  };
  readonly sessionRevoked: boolean;
}

export interface SnapshotPrincipal {
  subjectId: string;
  sessionId: string | null;
  iat?: number; // FR-016: the session's authentication time (min iat, amr)
}

export class SnapshotUnavailableError extends Error {
  constructor(
    readonly reason: 'read_failed' | 'subject_mismatch' | 'incomplete',
  ) {
    super(`authorization snapshot unavailable: ${reason}`);
  }
}

type SnapshotPrisma = Pick<
  PrismaService,
  | 'tenants'
  | 'user_roles'
  | 'tenant_security_settings'
  | 'user_sessions'
  | 'public_users'
  | '$queryRaw'
  | 'access_grants'
  | 'access_grant_revocations'
  | 'platform_grant_revocations'
  | 'profiles'
> &
  leaf.LeafSchoolPrisma;

type PrincipalRequest = {
  user?: {
    sub?: string;
    userId?: string;
    sessionId?: string | null;
    iat?: number;
  };
  headers?: Record<string, unknown>;
};

const CARRIED = Symbol.for('brightpath.requestAuthorizationSnapshot.carried');
const pending = new WeakMap<object, Promise<RequestAuthorizationSnapshot>>();

export function isRequestSnapshot(
  value: AuthorizationSnapshot | undefined,
): value is RequestAuthorizationSnapshot {
  return (value as { kind?: unknown } | undefined)?.kind === 'request';
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const key of Reflect.ownKeys(value)) {
      deepFreeze((value as Record<PropertyKey, unknown>)[key]);
    }
    Object.freeze(value);
  }
  return value;
}

/**
 * Carry a snapshot taken without a request (BFF validation calls the strategy
 * with only a token) on the principal object as a non-enumerable, non-JSON
 * property, so the request that later adopts this principal reuses it.
 */
export function carrySnapshot(
  principal: object,
  snapshot: RequestAuthorizationSnapshot,
): void {
  Object.defineProperty(principal, CARRIED, {
    value: snapshot,
    enumerable: false,
    writable: false,
    configurable: false,
  });
}

/**
 * The snapshot carried on a principal (BFF token-only validation), for the
 * browser-safe session projection (assurance / mfaRequired). Read-only.
 */
export function carriedSnapshotOf(
  principal: unknown,
): RequestAuthorizationSnapshot | undefined {
  return carried(principal);
}

function carried(principal: unknown): RequestAuthorizationSnapshot | undefined {
  if (!principal || typeof principal !== 'object') return undefined;
  return (principal as { [CARRIED]?: RequestAuthorizationSnapshot })[CARRIED];
}

/** Builds (never attaches) one deep-frozen snapshot from live reads. */
export async function buildRequestAuthorizationSnapshot(
  prisma: SnapshotPrisma,
  principal: SnapshotPrincipal,
): Promise<RequestAuthorizationSnapshot> {
  // SEC-059: global guards reach this builder before Passport's pre-scope check.
  await assertProductionProviderSessionLiveBeforeScope(
    prisma,
    principal.subjectId,
    principal.sessionId,
  );
  try {
    const subjectId = principal.subjectId;
    const profile = await prisma.profiles.findUnique({
      where: { id: subjectId },
      select: {
        tenant_id: true,
        organization_id: true,
        status: true,
        updated_at: true,
        must_change_password: true,
      },
    });
    const tenantId = profile?.tenant_id ?? null;
    const [
      tenantRow,
      roles,
      settings,
      assuranceRead,
      sessionRevoked,
      grantRequiresMfa,
    ] = await Promise.all([
      tenantId
        ? prisma.tenants.findUnique({
            where: { id: tenantId },
            select: {
              status: true,
              is_active: true,
              subscription_status: true,
            },
          })
        : Promise.resolve(null),
      prisma.user_roles.findMany({
        // prisma-scan-allow-unbounded: authorization must consider the complete
        // role set; DISTINCT bounds it by the finite role catalogue times the
        // caller's own schools.
        where: { user_id: subjectId, tenant_id: tenantId ?? null },
        select: { role: true, tenant_id: true, organization_id: true },
        distinct: ['role', 'organization_id'],
      }),
      tenantId
        ? prisma.tenant_security_settings.findUnique({
            where: { tenant_id: tenantId },
            select: { require_mfa: true },
          })
        : Promise.resolve(null),
      loadSessionAssurance(prisma, subjectId, principal.sessionId),
      sessionTracking.isSessionRevoked(
        prisma as PrismaService,
        subjectId,
        principal.sessionId,
        principal.iat,
        tenantId,
      ),
      principalHoldsMfaRequiredRole(prisma as never, tenantId, subjectId),
    ]);
    const storedRows = roles.map((r) => ({
      role: r.role,
      organization_id: r.organization_id ?? null,
    }));
    // INV-AUTHZ-350: a platform label counts only for a tenant-less principal
    // with a live operator grant. Every later guard reads the filtered rows.
    const roleRows =
      tenantId === null
        ? await withoutUnprovenPlatformLabels(prisma, subjectId, storedRows)
        : withoutPlatformLabels(storedRows);
    // Narrowing only: a dropped label keeps its second-factor requirement.
    const droppedPlatformLabel = roleRows.length < storedRows.length;
    // A revoked session never carries assurance, whatever its elevation row says.
    const { elevation, hasVerifiedFactor: providerHoldsFactor } = assuranceRead;
    const sessionProven = elevation !== null && !sessionRevoked;
    // SEC-005 / F5: proof implies a verified factor, whatever the read says.
    const hasVerifiedFactor = sessionProven || providerHoldsFactor;
    const { leafSchoolId, schoolGrants } = await leaf.resolveLeafSchool(
      prisma,
      tenantId,
      subjectId,
      profile?.organization_id ?? null,
      roleRows,
    );
    const service = new AuthorizationSnapshotService(prisma as PrismaService);
    // SCALE-1 (INV-SCALE-001): `user` and `revoked` derive from the SAME
    // public_users row, so this build reads it once. The memo lives only in
    // this build call (one request); nothing survives to the next request.
    let subjectRow:
      Promise<Parameters<typeof snapshotUserFromRow>[0]> | undefined;
    const readSubjectRow = () =>
      (subjectRow ??= prisma.public_users.findFirst({
        where: { id: subjectId },
        select: SNAPSHOT_USER_SELECT,
      }) as never);
    const sources: AuthorizationSources = {
      user: async (id) =>
        id === subjectId
          ? snapshotUserFromRow(await readSubjectRow())
          : service.user(id),
      // One tenants read serves both core and guard state; a public_users
      // tenant that differs from the profile tenant resolves to no tenant.
      tenant: (id) =>
        Promise.resolve(
          id === tenantId && tenantRow ? tenantStateFromRow(tenantRow) : null,
        ),
      grants: () => service.grants(),
      revoked: async (id) =>
        id === subjectId
          ? snapshotRevokedFromRow(await readSubjectRow())
          : service.revoked(id),
    };
    const assurance: Assurance = sessionProven ? 'aal2' : 'aal1';
    const core = await buildAuthorizationSnapshot(sources, {
      subjectId,
      assurance,
      leafSchoolId,
    });
    const snapshot: RequestAuthorizationSnapshot = {
      ...core,
      kind: 'request',
      sessionId: principal.sessionId,
      profile: {
        found: profile !== null && profile !== undefined,
        status: profile?.status ?? null,
        tenantId,
        organizationId: profile?.organization_id ?? null,
        mustChangePassword: profile?.must_change_password === true,
        updatedAtMs: profile?.updated_at
          ? new Date(profile.updated_at).getTime()
          : null,
      },
      principalTenantId: tenantId,
      tenantState: tenantId
        ? {
            found: !!tenantRow,
            status: tenantRow?.status ?? null,
            isActive: tenantRow?.is_active ?? null,
            inactive: isTenantRowInactive(tenantRow),
          }
        : null,
      roleRows,
      mfa: {
        requireMfa: settings?.require_mfa === true,
        factor: sessionProven ? elevationFactor(elevation) : null,
        sessionProven,
        hasVerifiedFactor,
        grantRequiresMfa: grantRequiresMfa || droppedPlatformLabel,
      },
      sessionRevoked,
    };
    // INV-SCALE-001: the leaf's grant read stays with THIS request's snapshot.
    return leaf.rememberSchoolGrants(deepFreeze(snapshot), schoolGrants);
  } catch (error) {
    if (error instanceof SnapshotUnavailableError) throw error;
    throw new SnapshotUnavailableError('read_failed');
  }
}

function elevationFactor(elevation: SessionElevation): SnapshotMfaFactor {
  return {
    id: elevation.factorId,
    version: elevation.principalEpoch,
    verifiedAtMs: elevation.elevatedAtMs,
  };
}

/**
 * The authenticated subject of this request, or null when the request carries
 * no credential at all (SupabaseGuard then fails closed). A present but
 * unverifiable bearer throws 401 — skipping it would fail open.
 */
export async function resolveSnapshotPrincipal(
  request: PrincipalRequest,
): Promise<SnapshotPrincipal | null> {
  const user = request.user;
  const fromUser = (): SnapshotPrincipal | null => {
    const subjectId = user?.sub ?? user?.userId;
    return subjectId
      ? {
          subjectId,
          sessionId: user?.sessionId ?? null,
          // FR-016: the upstream principal keeps the verified amr claims.
          iat: sessionTracking.sessionAuthenticatedAtSeconds(user ?? {}),
        }
      : null;
  };
  // Only the BFF intake of THIS request can establish a cookie principal.
  if (hasValidatedBffPrincipal(request)) return fromUser();
  const outcome = await verifyRequestBearer(request);
  // No bearer: a principal an upstream server guard already authenticated, or
  // none at all (SupabaseGuard then fails closed).
  if (outcome.status === 'absent') return fromUser();
  if (outcome.status === 'unverifiable') throw unverifiable();
  const payload = outcome.payload as unknown as Record<string, unknown>;
  const sub = payload.sub;
  if (payload.role !== 'authenticated' || typeof sub !== 'string' || !sub) {
    throw unverifiable();
  }
  const sid = payload.session_id;
  return {
    subjectId: sub,
    sessionId: typeof sid === 'string' && sid.length > 0 ? sid : null,
    iat: sessionTracking.sessionAuthenticatedAtSeconds(payload),
  };
}

/**
 * Lazily take THE request snapshot. The first caller builds it; every later
 * caller (and a concurrent one) receives the same frozen object. `principal`
 * is passed by the strategy, which holds the payload it just verified;
 * guards omit it and the authenticated subject is resolved from the request.
 * Returns null only when the request is unauthenticated.
 */
export async function requestAuthorizationSnapshot(
  prisma: SnapshotPrisma,
  request: object,
  principal?: SnapshotPrincipal,
): Promise<RequestAuthorizationSnapshot | null> {
  const subject = principal ?? (await resolveSnapshotPrincipal(request));
  if (!subject) return null;
  const existing = readSnapshot(request);
  if (existing) return checked(existing, subject.subjectId);
  const inFlight = pending.get(request);
  if (inFlight) return checked(await inFlight, subject.subjectId);
  const adopted = carried((request as PrincipalRequest).user);
  const build = adopted
    ? Promise.resolve(adopted)
    : buildRequestAuthorizationSnapshot(prisma, subject);
  const attached = build.then((snapshot) => {
    if (!readSnapshot(request)) attachSnapshot(request, snapshot);
    return readSnapshot(request) as RequestAuthorizationSnapshot;
  });
  pending.set(request, attached);
  return checked(await attached, subject.subjectId);
}

function checked(
  snapshot: AuthorizationSnapshot,
  subjectId: string,
): RequestAuthorizationSnapshot {
  if (!isRequestSnapshot(snapshot))
    throw new SnapshotUnavailableError('incomplete');
  if (snapshot.subjectId !== subjectId)
    throw new SnapshotUnavailableError('subject_mismatch');
  return snapshot;
}

/**
 * Right after authentication: attach a snapshot the strategy carried on the
 * principal (BFF token-only validation) to the request that adopted it, when
 * the request has none yet and the subject matches. Never builds or reads.
 */
export function adoptCarriedSnapshot(request: {
  user?: unknown;
}): RequestAuthorizationSnapshot | undefined {
  const existing = readSnapshot(request);
  if (existing) return isRequestSnapshot(existing) ? existing : undefined;
  const snapshot = carried(request.user);
  const user = request.user as { sub?: string; userId?: string } | undefined;
  if (!snapshot || snapshot.subjectId !== (user?.sub ?? user?.userId))
    return undefined;
  attachSnapshot(request, snapshot);
  return snapshot;
}

/** The snapshot a later guard must find; missing or partial fails closed. */
export function requireRequestSnapshot(
  request: object,
): RequestAuthorizationSnapshot {
  const snapshot = readSnapshot(request);
  if (!isRequestSnapshot(snapshot))
    throw new SnapshotUnavailableError('incomplete');
  return snapshot;
}

/**
 * Principal liveness every authority guard sees identically: a disabled
 * profile, a revoked session or an inactive tenant ends access. `locked` is
 * decided only by the strategy (it owns the tenant lockout policy).
 */
export function principalLivenessFailure(
  snapshot: RequestAuthorizationSnapshot,
): 'disabled' | 'session_revoked' | 'tenant_inactive' | null {
  const status = snapshot.profile.status;
  if (
    typeof status === 'string' &&
    DISABLED_PROFILE_STATUSES.includes(status)
  ) {
    return 'disabled';
  }
  if (snapshot.tenantState?.inactive) return 'tenant_inactive';
  if (snapshot.sessionRevoked) return 'session_revoked';
  return null;
}
