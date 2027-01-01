import { createHash } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { INSTITUTION_LEAF_TYPE } from './organization-institutions-taxonomy.constants';

/**
 * Feature 62 setup primitives shared by the institution, taxonomy and policy
 * services. Prisma runs as service_role and bypasses RLS, so every query these
 * services make names tenant_id AND the leaf organization_id explicitly.
 */

export type Db = PrismaService | Prisma.TransactionClient;

export interface SetupActor {
  tenantId: string;
  userId: string;
  /** This session proved a second factor; absent counts as not proven. */
  secondFactorProven?: boolean;
  /** Provider session, for reading the second factor again under a lock. */
  sessionId?: string | null;
}

export interface LeafContext extends SetupActor {
  organizationId: string;
}

/** Tenant and actor come from the verified session, never the body. */
export function setupActorOf(req: {
  user?: {
    sub?: string | null;
    tenant_id?: string | null;
    sessionId?: string | null;
  };
}): SetupActor {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: requireActorId(req.user?.sub),
    secondFactorProven: secondFactorProven(req),
    sessionId: req.user?.sessionId ?? null,
  };
}

function secondFactorProven(req: { user?: { sub?: string | null } }): boolean {
  try {
    const snapshot = requireRequestSnapshot(req);
    return (
      snapshot.subjectId === req.user?.sub &&
      snapshot.mfa.sessionProven === true
    );
  } catch {
    return false;
  }
}

/** The leaf must be a same-tenant school organization; anything else is 404. */
export async function loadLeaf(
  db: Db,
  ctx: LeafContext,
): Promise<{ id: string; type: string }> {
  const leaf = await db.organizations.findFirst({
    where: {
      id: ctx.organizationId,
      tenant_id: ctx.tenantId,
      type: INSTITUTION_LEAF_TYPE,
    },
    select: { id: true, type: true },
  });
  if (!leaf) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Institution not found',
    );
  }
  return leaf;
}

/** Stable digest over the semantic request, bound to its operation id. */
export function semanticDigest(
  operation: string,
  payload: Record<string, unknown>,
): string {
  const canonical = JSON.stringify(
    { operation, ...payload },
    Object.keys({ operation, ...payload }).sort(),
  );
  return createHash('sha256').update(canonical).digest('hex');
}

/** Idempotency-Key is mandatory on every setup mutation. */
export function requireIdempotencyKey(header: string | undefined): string {
  const key = header?.trim();
  if (!key || key.length > 255) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'Idempotency-Key header is required',
    );
  }
  return key;
}

export function idempotencyConflict(): DomainException {
  // The registered (O-53-4) code; the underscore spelling is only a legacy
  // alias decoded for one version window (error-contract.registry.ts).
  return new DomainException(
    ErrorCode.IDEMPOTENCY_KEY_REUSED,
    'This intent was already used for a different request',
  );
}

export function versionConflict(current: number | null): DomainException {
  return new DomainException(
    ErrorCode.INSTITUTION_VERSION_CONFLICT,
    'The institution changed since this version was read',
    { current_version_no: current },
  );
}

export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

/** Audit row written in the SAME transaction as the effect it records. */
export async function auditSetup(
  tx: Prisma.TransactionClient,
  ctx: LeafContext,
  action: string,
  resourceType: string,
  resourceId: string,
  changes: Record<string, unknown> = {},
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: ctx.tenantId,
      user_id: ctx.userId,
      school_id: ctx.organizationId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes: changes as Prisma.InputJsonValue,
      status: 'success',
    },
  });
}

/** Keyset page: one extra row decides whether another page exists. */
export function keysetPage<T extends { version_no: number }>(
  rows: T[],
  limit: number,
): { items: T[]; next_before_version_no: number | null } {
  const items = rows.slice(0, limit);
  const next =
    rows.length > limit ? (items[items.length - 1]?.version_no ?? null) : null;
  return { items, next_before_version_no: next };
}

export interface TaxonomyRow {
  id: string;
  organization_id: string;
  version_no: number;
  institution_type: string;
  local_label: string | null;
  intent_digest: string;
  created_at: Date;
}

/** Public projection of a taxonomy version (no intent or digest columns). */
export function taxonomyView(t: TaxonomyRow) {
  return {
    id: t.id,
    organization_id: t.organization_id,
    version_no: t.version_no,
    institution_type: t.institution_type,
    local_label: t.local_label,
    created_at: t.created_at,
  };
}

/** Created-institution response; a classification never enables an operation. */
export function institutionView(
  organizationId: string,
  type: string,
  schoolId: string,
  taxonomy: TaxonomyRow,
) {
  return {
    organization_id: organizationId,
    organization_type: type,
    school_id: schoolId,
    taxonomy: taxonomyView(taxonomy),
    enabled_operations: [] as string[],
  };
}
