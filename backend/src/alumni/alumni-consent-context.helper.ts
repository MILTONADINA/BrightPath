import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuditService } from '../audit/audit.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireAlumniScope } from './alumni-organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  identityRefusal,
  type ImmutableAwardFacts,
} from '../common/graph-alumni-profile-consent-policy-helper';

/**
 * BPB-ALUMNI-PROFILE-CONSENT D3 - shared context for every alumni consent
 * primitive. Prisma runs as service_role and bypasses RLS, so the tenant and
 * leaf-school predicates below are the only isolation on this path.
 */

/** A principal proved to be the adult alumnus (subject authority). */
export interface AlumniSubject {
  alumniId: string;
  adult: boolean;
}

/** Facts owned by other features; supplied through adapters only. */
export interface AlumniConsentPorts {
  /** Binds an authenticated user to exactly one alumnus (alumni logins). */
  resolveSubject(
    tenantId: string,
    userId: string,
  ): Promise<AlumniSubject | null>;
  /** The academic-publication authority for an immutable award version. */
  awardFacts(
    tenantId: string,
    awardRef: string,
    awardVersion: number,
  ): Promise<ImmutableAwardFacts | null>;
}

/**
 * No adapter is configured in this build: alumni logins are a later profile
 * and the immutable award authority does not exist yet. Both answer null, so
 * every subject operation and every award link refuses instead of guessing.
 */
export const UNCONFIGURED_ALUMNI_CONSENT_PORTS: AlumniConsentPorts = {
  resolveSubject: () => Promise.resolve(null),
  awardFacts: () => Promise.resolve(null),
};

export interface AlumniConsentDeps {
  prisma: PrismaService;
  audit: AuditService;
  ports: AlumniConsentPorts;
  /** Server clock; injected so tests never depend on row timestamps. */
  now: () => Date;
}

/** The admitted aggregate every write and read in this feature operates on. */
export interface AlumniConsentCtx {
  tenantId: string;
  organizationId: string;
  alumniId: string;
  identityVersion: number;
  actorUserId: string | null;
  actorKind: 'SUBJECT' | 'STAFF';
}

const NOT_FOUND = () => new NotFoundException('Alumni not found');

async function loadAdmitted(
  prisma: PrismaService,
  where: Prisma.alumniWhereInput,
): Promise<{ id: string; organization_id: string; identity_version: number }> {
  const row = await prisma.alumni.findFirst({
    where,
    select: {
      id: true,
      tenant_id: true,
      organization_id: true,
      identity_version: true,
    },
  });
  if (!row) throw NOT_FOUND();
  // FR-004: an identity without its own leaf scope or version is refused.
  const reason = identityRefusal(row);
  if (reason || !row.organization_id) {
    throw new DomainException(
      ErrorCode.ALUMNI_AGGREGATE_INCOMPLETE,
      'Alumni record is missing its scope or identity version',
      { reason: reason ?? 'leaf_missing' },
    );
  }
  return {
    id: row.id,
    organization_id: row.organization_id,
    identity_version: row.identity_version,
  };
}

/** Subject authority: only the adult alumnus acts on their own grants. */
export async function resolveSubjectCtx(
  deps: AlumniConsentDeps,
  tenantId: string,
  userId: string | null,
): Promise<AlumniConsentCtx> {
  if (!userId) throw NOT_FOUND();
  const subject = await deps.ports.resolveSubject(tenantId, userId);
  // A denied and a non-existent alumnus answer the same (no presence leak).
  // A minor is never a subject for this feature (LB-08, R-5).
  if (!subject || subject.adult !== true) throw NOT_FOUND();
  const row = await loadAdmitted(deps.prisma, {
    id: subject.alumniId,
    tenant_id: tenantId,
  });
  return {
    tenantId,
    organizationId: row.organization_id,
    alumniId: row.id,
    identityVersion: row.identity_version,
    actorUserId: userId,
    actorKind: 'SUBJECT',
  };
}

/** Staff path: tenant plus leaf-school predicate on the alumnus's own scope. */
export async function resolveStaffCtx(
  deps: Pick<AlumniConsentDeps, 'prisma'>,
  tenantId: string,
  alumniId: string,
  actorUserId: string | null,
  rawScope: ActorOrganizationScope | undefined,
): Promise<AlumniConsentCtx> {
  const scope = requireAlumniScope(rawScope);
  const row = await loadAdmitted(deps.prisma, {
    id: alumniId,
    tenant_id: tenantId,
    ...(scope.tenantWide
      ? {}
      : { organization_id: { in: scope.organizationIds } }),
  });
  return {
    tenantId,
    organizationId: row.organization_id,
    alumniId: row.id,
    identityVersion: row.identity_version,
    actorUserId,
    actorKind: 'STAFF',
  };
}

/** Every query in this feature carries these three predicates. */
export function scopedWhere(ctx: AlumniConsentCtx) {
  return {
    tenant_id: ctx.tenantId,
    organization_id: ctx.organizationId,
    alumni_id: ctx.alumniId,
  };
}

/** Intent replay: same intent and same request returns the first effect. */
export function assertSameIntent(
  existing: Record<string, unknown> | null,
  expected: Record<string, unknown>,
): boolean {
  if (!existing) return false;
  for (const [key, value] of Object.entries(expected)) {
    const current = existing[key];
    const same =
      current instanceof Date && value instanceof Date
        ? current.getTime() === value.getTime()
        : current === value;
    if (!same) {
      throw new ConflictException({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        message: 'intent_id was already used for a different request',
      });
    }
  }
  return true;
}

/** Audit facts carry actor, authority and version only, never values. */
export function auditConsentEvent(
  deps: Pick<AlumniConsentDeps, 'audit'>,
  ctx: AlumniConsentCtx,
  event: string,
  resourceId: string,
  /** `purpose` is an AlumniGrantPurpose code, kept as stored text. */
  changes: { version: number; purpose?: string },
  tx: Prisma.TransactionClient,
): Promise<void> {
  return deps.audit.logAwait(
    {
      tenantId: ctx.tenantId,
      userId: ctx.actorUserId,
      action: 'CREATE',
      resourceType: event,
      resourceId,
      schoolId: ctx.organizationId,
      changes: { ...changes, actor_kind: ctx.actorKind },
    },
    { tx },
  );
}

/** DI token for the adapters owned by other features (alumni logins, awards). */
export const ALUMNI_CONSENT_PORTS = 'ALUMNI_CONSENT_PORTS';

export function buildConsentDeps<E>(
  prisma: PrismaService,
  audit: AuditService,
  encryption: E,
  ports: AlumniConsentPorts | undefined,
): AlumniConsentDeps & { encryption: E } {
  return {
    prisma,
    audit,
    encryption,
    ports: ports ?? UNCONFIGURED_ALUMNI_CONSENT_PORTS,
    now: () => new Date(),
  };
}

/** ISO request window to instants. */
export function grantWindow(dto: { window_start: string; window_end: string }) {
  return {
    window_start: new Date(dto.window_start),
    window_end: new Date(dto.window_end),
  };
}

/** Provisional grant/visibility/publication write limit: 30 per 60 s. */
export const ALUMNI_GRANT_WRITE_LIMIT = { long: { ttl: 60000, limit: 30 } };
/** Provisional contact update limit: 5 per 60 s per alumnus. */
export const ALUMNI_CONTACT_WRITE_LIMIT = { long: { ttl: 60000, limit: 5 } };

/**
 * `[tenantId, userId]` of the authenticated caller for subject routes. Only
 * the alumnus acts on their own consent, so a support session has no subject
 * and answers not-found like an unbound login (PROVISIONAL, BM-242).
 */
export function subjectFromRequest(
  req: RoleScopedRequest,
): readonly [string, string | null] {
  return [
    requireTenantId(req.user?.tenant_id),
    req.user?.impersonationSessionId
      ? null
      : (req.user?.sub ?? req.user?.userId ?? null),
  ] as const;
}
