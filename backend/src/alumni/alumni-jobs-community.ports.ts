import { releaseOnStepUp } from '../common/errors/step-up-refusal.exception';
import {
  ConflictException,
  Logger,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { AlumniPolicyPorts } from './governed-policies/governed-policy.ports';
import { DomainException, ErrorCode } from '../common/errors';
import { requireTenantId } from '../common/require-tenant-id';
import { isImpersonatedRequest } from '../common/request-identity';
import type {
  AlumniJobsCommunityCapability,
  AlumniJobsCommunityFlag,
} from '../common/capabilities/alumni-jobs-community.capabilities';
import type {
  AlumniSignal,
  DestinationHostPolicy,
  ForumBindingFacts,
  ViewerAudience,
} from '../common/graph-alumni-jobs-community-policy-helper';

/**
 * BPB-ALUMNI-JOBS-COMMUNITY adapters for facts owned by other features or by
 * undecided owner acts. Every unconfigured answer DENIES:
 *  - flags come from the signed release profile (ADR-007; none signed);
 *  - capability grants are undecided (OWNER-GRANT-001);
 *  - poster verification and viewer audience come from
 *    BPB-ALUMNI-PROFILE-CONSENT (no alumnus-principal binding exists yet);
 *  - destination host lists are school policy (LB-07);
 *  - the moderated forum service comes from BPA-COMMUNICATION-MODERATION;
 *  - no messaging provider is approved (O-09-1, OWNER-PROVIDER-001).
 */
export interface AlumniJobsCommunityPorts {
  flagEnabled(
    tenantId: string,
    flag: AlumniJobsCommunityFlag,
  ): Promise<boolean>;
  hasCapability(
    tenantId: string,
    userId: string,
    organizationId: string,
    capability: AlumniJobsCommunityCapability,
  ): Promise<boolean>;
  posterVerified(
    tenantId: string,
    userId: string,
    organizationId: string,
  ): Promise<boolean>;
  viewerAudience(
    tenantId: string,
    userId: string,
  ): Promise<ViewerAudience | null>;
  /** The alumni record the signed-in principal is bound to, if any. */
  viewerAlumniId(tenantId: string, userId: string): Promise<string | null>;
  destinationHostPolicy(
    tenantId: string,
    organizationId: string,
  ): Promise<DestinationHostPolicy | null>;
  forumBinding(
    tenantId: string,
    organizationId: string,
  ): Promise<ForumBindingFacts | null>;
  providerApproved(tenantId: string, channel: string): Promise<boolean>;
  /** Provider adapter (sandbox only); a timeout answers INDETERMINATE, never SENT. */
  deliver(
    tenantId: string,
    dispatchId: string,
    channel: string,
  ): Promise<'SENT' | 'INDETERMINATE'>;
}

export const ALUMNI_JOBS_COMMUNITY_PORTS = Symbol(
  'ALUMNI_JOBS_COMMUNITY_PORTS',
);

export const UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS: AlumniJobsCommunityPorts =
  {
    flagEnabled: () => Promise.resolve(false),
    hasCapability: () => Promise.resolve(false),
    posterVerified: () => Promise.resolve(false),
    viewerAudience: () => Promise.resolve(null),
    viewerAlumniId: () => Promise.resolve(null),
    destinationHostPolicy: () => Promise.resolve(null),
    forumBinding: () => Promise.resolve(null),
    providerApproved: () => Promise.resolve(false),
    deliver: () => Promise.resolve('INDETERMINATE'),
  };

export interface AlumniJcDeps {
  prisma: PrismaService;
  audit: AuditService;
  ports: AlumniJobsCommunityPorts;
  /** Governed quiet-hours access for dispatch; absent means refused. */
  policyPorts?: AlumniPolicyPorts;
}

export interface AlumniJcActor {
  tenantId: string;
  userId: string;
}

const signalLogger = new Logger('AlumniJobsCommunitySignals');

/** Signals carry only the signal name and the opaque tenant id (LB-26). */
export function emitAlumniSignal(
  signal: AlumniSignal,
  tenantId: string,
  value = 1,
): void {
  signalLogger.warn(JSON.stringify({ signal, tenantId, value }));
}

/** Off means absent: an unadmitted feature answers the registered disabled code. */
export async function requireFlag(
  deps: AlumniJcDeps,
  tenantId: string,
  flag: AlumniJobsCommunityFlag,
): Promise<void> {
  if (!(await deps.ports.flagEnabled(tenantId, flag))) {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not available',
    );
  }
}

export async function requireCapability(
  deps: AlumniJcDeps,
  actor: AlumniJcActor,
  organizationId: string,
  capability: AlumniJobsCommunityCapability,
): Promise<void> {
  const granted = await deps.ports
    .hasCapability(actor.tenantId, actor.userId, organizationId, capability)
    // The gate runs before any write.
    .catch(releaseOnStepUp);
  if (!granted) {
    throw new DomainException(
      ErrorCode.ALUMNI_CAPABILITY_DENIED,
      'Not permitted',
    );
  }
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const child = (value as Record<string, unknown>)[key];
      if (child !== undefined) out[key] = canonical(child);
    }
    return out;
  }
  return value;
}

/** Effect digest binding operation, actor, target and normalised body. */
export function alumniIntentDigest(
  operation: string,
  actor: AlumniJcActor,
  targetId: string | null,
  body: unknown,
): string {
  const normalised = JSON.parse(JSON.stringify(body ?? null)) as unknown;
  const payload = JSON.stringify(
    canonical({
      operation,
      tenant: actor.tenantId,
      actor: actor.userId,
      target_id: targetId,
      body: normalised,
    }),
  );
  return createHash('sha256').update(payload, 'utf8').digest('hex');
}

/**
 * Same intent and digest replays the committed row; same intent with another
 * digest is refused with the shared idempotency code.
 */
export function replayOrRefuse<T extends { intent_digest: string }>(
  existing: T | null,
  digest: string,
): T | null {
  if (!existing) return null;
  if (existing.intent_digest !== digest) {
    throw new ConflictException({
      statusCode: 409,
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent was already used for a different request',
    });
  }
  return existing;
}

/** Tenant and principal from the authenticated request; never from the body. */
export function alumniJcActorFrom(req: {
  user?: {
    tenant_id?: string | null;
    sub?: string;
    userId?: string;
    actorSub?: string | null;
    impersonationSessionId?: string | null;
  } | null;
}): AlumniJcActor {
  // `sub` is the impersonated person; their grants are never read.
  if (isImpersonatedRequest({ user: req.user ?? undefined }))
    throw new ForbiddenException();
  const userId = req.user?.sub ?? req.user?.userId;
  if (!userId) throw new UnauthorizedException();
  return { tenantId: requireTenantId(req.user?.tenant_id), userId };
}
