import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireActorId } from '../common/require-actor-id';
import {
  decideAuditDisclosure,
  isSupportPrincipal,
  type AuditDisclosureDecision,
  type AuditDisclosureOperation,
  type AuditDisclosurePrincipal,
} from '../common/graph-security-audit-policy-helper';
import type {
  SecurityAuditCapability,
  SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';

/**
 * FR-009 / FR-010 / FR-013: every audit read, export, verify and grant step
 * is a disclosure. The decision is pure (policy helper); this file loads the
 * active exceptional grant, writes the auditor-of-the-auditor receipt BEFORE
 * any fact is returned, and turns a denial into one identity-opaque error.
 */
const logger = new Logger('AuditDisclosure');

export type AuditReceiptKind =
  | 'READ'
  | 'EXPORT_CREATED'
  | 'DOWNLOAD'
  | 'VERIFY'
  | 'GRANT_REQUESTED'
  | 'GRANT_APPROVED'
  | 'GRANT_REVOKED'
  | 'DENIED';

export interface AuditRequestLike {
  user?: {
    sub?: string;
    tenant_id?: string;
    impersonationSessionId?: string;
    sessionId?: string | null;
  };
  authorizedRoles?: readonly string[];
  userRoles?: readonly string[];
  headers?: Record<string, string | string[] | undefined>;
}

/**
 * INV-TENANCY-012: a missing actor is refused (401), never coerced to ''.
 * Tenants stay honest: null marks a platform-only principal, and the
 * disclosure policy denies anything that needs a tenant match.
 */
export function auditPrincipalFromRequest(
  req: AuditRequestLike,
): AuditDisclosurePrincipal {
  return {
    userId: requireActorId(req.user?.sub),
    tenantId: req.user?.tenant_id ?? null,
    roles: [...(req.userRoles ?? req.authorizedRoles ?? [])],
    impersonating: Boolean(req.user?.impersonationSessionId),
  };
}

export function auditCorrelationId(req: AuditRequestLike): string | null {
  const raw =
    req.headers?.['x-correlation-id'] ?? req.headers?.['x-request-id'];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value ? String(value).slice(0, 128) : null;
}

/** The identity-opaque denial: same code, message and shape for every cause. */
export function auditDisclosureDenied(): DomainException {
  return new DomainException(
    ErrorCode.AUDIT_EXPORT_NOT_AUTHORIZED,
    'This audit operation is not available.',
  );
}

export async function findUsableExceptionalGrant(
  prisma: PrismaService,
  tenantId: string,
  granteeId: string,
  now: Date,
) {
  return prisma.audit_exceptional_grants.findFirst({
    where: {
      tenant_id: tenantId,
      grantee_id: granteeId,
      approved_at: { not: null },
      revoked_at: null,
      expires_at: { gt: now },
    },
    orderBy: { expires_at: 'desc' },
  });
}

export async function writeAuditDisclosureReceipt(
  prisma: PrismaService | Prisma.TransactionClient,
  receipt: {
    tenantId: string;
    organizationId?: string | null;
    actorId: string;
    support: boolean;
    kind: AuditReceiptKind;
    route: string;
    purpose?: string | null;
    snapshotId?: string | null;
    grantId?: string | null;
    capabilityHash?: string | null;
    capabilityExpiresAt?: Date | null;
    correlationId?: string | null;
  },
) {
  return prisma.audit_disclosure_receipts.create({
    data: {
      tenant_id: receipt.tenantId,
      organization_id: receipt.organizationId ?? null,
      actor_id: receipt.actorId,
      actor_kind: receipt.support ? 'SUPPORT' : 'TENANT_PRINCIPAL',
      kind: receipt.kind,
      route: receipt.route,
      purpose: receipt.purpose ?? null,
      snapshot_id: receipt.snapshotId ?? null,
      grant_id: receipt.grantId ?? null,
      capability_hash: receipt.capabilityHash ?? null,
      capability_expires_at: receipt.capabilityExpiresAt ?? null,
      correlation_id: receipt.correlationId ?? null,
    },
    select: { id: true },
  });
}

/**
 * Authorizes one disclosure and records it. A READ receipt is written before
 * the caller reads; a denial is recorded (best effort, never leaking) and
 * thrown as the identity-opaque error. Returns the allowed decision.
 */
export async function authorizeAuditDisclosure(
  prisma: PrismaService,
  capabilities: SecurityAuditCapabilitySource,
  input: {
    req: AuditRequestLike;
    operation: AuditDisclosureOperation;
    capability: SecurityAuditCapability | null;
    targetTenantId: string | null;
    route: string;
    purpose?: string | null;
    recordRead?: boolean;
  },
): Promise<Extract<AuditDisclosureDecision, { allowed: true }>> {
  const principal = auditPrincipalFromRequest(input.req);
  const now = new Date();
  const support = isSupportPrincipal(principal);
  const grant =
    support && input.targetTenantId && principal.userId
      ? await findUsableExceptionalGrant(
          prisma,
          input.targetTenantId,
          principal.userId,
          now,
        )
      : null;
  const decision = decideAuditDisclosure({
    principal,
    operation: input.operation,
    targetTenantId: input.targetTenantId,
    capabilityHeld: input.capability
      ? capabilities.holds(principal.roles, input.capability)
      : false,
    grant,
    now,
  });
  const base = {
    tenantId: input.targetTenantId ?? '',
    actorId: principal.userId,
    support,
    route: input.route,
    purpose: input.purpose ?? null,
    correlationId: auditCorrelationId(input.req),
  };
  if (!decision.allowed) {
    logger.warn(
      JSON.stringify({ event: 'audit.disclosure.denied', route: input.route }),
    );
    if (base.tenantId && base.actorId) {
      await writeAuditDisclosureReceipt(prisma, {
        ...base,
        kind: 'DENIED',
      }).catch(() =>
        logger.error('audit.disclosure.denied receipt not persisted'),
      );
    }
    throw auditDisclosureDenied();
  }
  if (input.recordRead !== false && input.operation === 'READ') {
    await writeAuditDisclosureReceipt(prisma, {
      ...base,
      kind: 'READ',
      grantId: decision.grantId,
    });
  }
  return decision;
}
