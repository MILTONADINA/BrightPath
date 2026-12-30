import { ConflictException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { GuestIdentityPolicy } from '../common/graph-alumni-event-model-policy-helper';
import type { AlumniEventCapability } from '../common/capabilities/alumni-events.capabilities';
import type { AlumniEventGrantSource } from './alumni-event-capability.guard';

/**
 * BPB-ALUMNI-EVENT-MODEL (feature 46) - shared plumbing for the event model
 * helpers: ports for facts owned by other authorities, request context,
 * leaf-school scope, intent digests, refusals, audit and signals.
 */

/** Adapters for facts this feature does not own. */
export interface AlumniEventPorts {
  /** A school-scoped venue reference, or null when it does not resolve. */
  schoolVenue(
    tenantId: string,
    organizationId: string,
    venueRef: string,
  ): Promise<{ display_name: string } | null>;
  /** Recipient consent for the event purpose (BPB-ALUMNI-PROFILE-CONSENT). */
  eventConsent(
    tenantId: string,
    organizationId: string,
    alumniId: string,
  ): Promise<boolean | null>;
  /** The exact-money obligation in the finance ledger (FR-006). */
  feeObligation(
    tenantId: string,
    organizationId: string,
    obligationRef: string,
  ): Promise<{ currency: string } | null>;
  /** Clearance of one participant, as the finance ledger states it (FR-011). */
  participantFeeClearance(
    tenantId: string,
    obligationRef: string,
    alumniId: string,
  ): Promise<{ cleared: boolean } | null>;
  /** The guest identity minimum from the legal matrix (LB-08). */
  guestIdentityPolicy(
    tenantId: string,
    organizationId: string,
  ): Promise<GuestIdentityPolicy | null>;
}

/**
 * No venue registry, consent authority, finance link or legal-matrix row is
 * wired in this build. Every lookup answers null, so publication, audience
 * eligibility, fee references and guest reservations refuse rather than guess.
 */
export const UNCONFIGURED_ALUMNI_EVENT_PORTS: AlumniEventPorts = {
  schoolVenue: () => Promise.resolve(null),
  eventConsent: () => Promise.resolve(null),
  feeObligation: () => Promise.resolve(null),
  participantFeeClearance: () => Promise.resolve(null),
  guestIdentityPolicy: () => Promise.resolve(null),
};

export const ALUMNI_EVENT_PORTS = Symbol('ALUMNI_EVENT_PORTS');

export interface AlumniEventDeps {
  prisma: PrismaService;
  audit: AuditService;
  ports: AlumniEventPorts;
  grants: AlumniEventGrantSource;
  now?: () => Date;
}

export interface AlumniEventContext {
  tenantId: string;
  actorUserId: string | null;
  scope: ActorOrganizationScope | undefined;
}

export type AlumniEventTx = Prisma.TransactionClient;

const logger = new Logger('AlumniEventModel');

export function alumniEventContext(req: RoleScopedRequest): AlumniEventContext {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorUserId: req.user?.sub ?? req.user?.userId ?? null,
    scope: req.organizationScope,
  };
}

export function nowOf(deps: AlumniEventDeps): Date {
  return deps.now ? deps.now() : new Date();
}

/** Leaf schools the capability guard admitted; never a tenant-wide wildcard. */
export function scopedOrganizationIds(ctx: AlumniEventContext): string[] {
  const ids = ctx.scope?.organizationIds;
  if (
    !ctx.scope ||
    ctx.scope.tenantWide ||
    !Array.isArray(ids) ||
    !ids.length
  ) {
    throw notFound();
  }
  return ids;
}

/** Cross-scope answers 404, never 403. */
export function assertOrganizationInScope(
  ctx: AlumniEventContext,
  organizationId: string | null | undefined,
): string {
  if (!organizationId || !scopedOrganizationIds(ctx).includes(organizationId)) {
    throw notFound();
  }
  return organizationId;
}

export function notFound(
  code: ErrorCode = ErrorCode.ALUMNI_EVENT_NOT_FOUND,
): DomainException {
  return new DomainException(code, 'Not found');
}

export function refusal(
  code: ErrorCode,
  message: string,
  details?: Record<string, unknown>,
): DomainException {
  return new DomainException(code, message, details);
}

/** The shared idempotency code: one intent with different content is a 409. */
export function intentReused(): ConflictException {
  return new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'This intent_id was already used with a different request',
  });
}

/** Digest of the effect-defining request: the intent plus every field and the route target. */
export function intentDigest(operation: string, value: unknown): string {
  return idempotencyFingerprint(`alumni-event-model:${operation}`, value);
}

/** Counter signal: the name only, no identifiers or payload. */
export function emitSignal(
  name:
    | 'event_capacity_conflict'
    | 'registration_replay_suppressed'
    | 'accommodation_disclosure_denied',
): void {
  logger.warn(`signal=${name}`);
}

/** Audit fact written inside the mutation's transaction (BP-AUDIT-WRITE-001). */
export async function auditInTx(
  deps: AlumniEventDeps,
  tx: AlumniEventTx,
  ctx: AlumniEventContext,
  fact: {
    action: 'CREATE' | 'UPDATE' | 'READ';
    resourceType: string;
    resourceId: string;
    organizationId: string;
    changes?: Record<string, unknown>;
  },
): Promise<void> {
  await deps.audit.logAwait(
    {
      tenantId: ctx.tenantId,
      userId: ctx.actorUserId,
      action: fact.action,
      resourceType: fact.resourceType,
      resourceId: fact.resourceId,
      schoolId: fact.organizationId,
      changes: fact.changes ?? {},
    },
    { tx },
  );
}

/** Refusal audited by code only (no request payload). */
export async function auditRefusal(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  operation: string,
  code: string,
): Promise<void> {
  await deps.audit.logAwait(
    {
      tenantId: ctx.tenantId,
      userId: ctx.actorUserId,
      action: 'CREATE',
      resourceType: `alumni_event_refusal:${operation}:${code}`,
    },
    { failClosed: true },
  );
}

/** True when the principal holds `capability` at the given leaf school now. */
export async function holdsCapability(
  deps: AlumniEventDeps,
  ctx: AlumniEventContext,
  capability: AlumniEventCapability,
  organizationId: string,
): Promise<boolean> {
  if (!ctx.actorUserId) return false;
  const schools = await deps.grants.schoolsHolding({
    tenantId: ctx.tenantId,
    principalId: ctx.actorUserId,
    capability,
  });
  return schools.includes(organizationId);
}

/**
 * Serializable unit of work. A serialization failure (P2034) is a 409 the
 * caller retries with the same intent, which then replays the committed
 * result; it is never retried here with a changed outcome.
 */
export async function serializable<T>(
  deps: AlumniEventDeps,
  work: (tx: AlumniEventTx) => Promise<T>,
): Promise<T> {
  try {
    return await deps.prisma.$transaction(work, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2034'
    ) {
      throw refusal(
        ErrorCode.ALUMNI_EVENT_CONCURRENT_CONFLICT,
        'A concurrent change won; retry with the same intent_id',
      );
    }
    throw error;
  }
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/** The leaf-scoped, new-model event (legacy rows without a leaf are never served). */
export async function loadScopedEvent(
  db: Pick<AlumniEventTx, 'alumni_events'>,
  ctx: AlumniEventContext,
  eventId: string,
) {
  const event = await db.alumni_events.findFirst({
    where: {
      id: eventId,
      tenant_id: ctx.tenantId,
      organization_id: { in: scopedOrganizationIds(ctx) },
      model_state: { not: null },
      archived_at: null,
    },
    select: {
      id: true,
      tenant_id: true,
      organization_id: true,
      model_state: true,
      current_version: true,
      published_version: true,
    },
  });
  if (!event || !event.organization_id) throw notFound();
  return { ...event, organization_id: event.organization_id };
}

/** The exact published version of a scoped event, or a refusal. */
export async function loadPublishedVersion(
  db: Pick<AlumniEventTx, 'alumni_event_versions'>,
  ctx: AlumniEventContext,
  event: {
    id: string;
    organization_id: string;
    published_version: number | null;
  },
) {
  if (!event.published_version) {
    throw refusal(
      ErrorCode.ALUMNI_EVENT_NOT_PUBLISHED,
      'Event is not published',
    );
  }
  const version = await db.alumni_event_versions.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: event.organization_id,
      event_id: event.id,
      version: event.published_version,
    },
  });
  if (!version) {
    throw refusal(
      ErrorCode.ALUMNI_EVENT_NOT_PUBLISHED,
      'Event is not published',
    );
  }
  return version;
}

/** The school's IANA timezone as configured on the tenant; never a server default. */
export async function schoolTimezone(
  db: Pick<AlumniEventTx, 'tenants'>,
  tenantId: string,
): Promise<string | null> {
  const tenant = await db.tenants.findUnique({
    where: { id: tenantId },
    select: { timezone: true },
  });
  return tenant?.timezone ?? null;
}
