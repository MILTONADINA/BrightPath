import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import {
  TENANT_RESTRICT_LIFT_OPERATION,
  TENANT_RESTRICT_OPERATION,
} from '../auth/tenant-restriction-state';
import { bumpAuthorityGeneration } from '../auth/authority-generation.helper';

/// feature-36 FR-022 (BP-TENANT-RESTRICT-001, LB-06-F10). Writes are append-only
/// transitions with compare-and-set on the restriction version, and a stable
/// intent_id per tenant so a replay returns the original transition.

export interface RestrictionTransitionInput {
  intent_id: string;
  base_version: number;
  effective_at: string;
  reason: string;
}

export interface RestrictionTransitionRecord {
  id: string;
  tenant_id: string;
  version: number;
  operation: string;
  restriction_id: string | null;
  effective_at: Date;
  reason: string;
  actor_id: string;
  intent_id: string;
  created_at: Date;
}

type RestrictionDb = Pick<
  PrismaService,
  'tenant_restriction_transitions' | 'tenants' | '$transaction'
>;

function isUniqueViolation(err: unknown): boolean {
  return (err as { code?: string } | null)?.code === 'P2002';
}

function sameTransition(
  row: RestrictionTransitionRecord,
  wanted: {
    operation: string;
    restriction_id: string | null;
    effective_at: Date;
    reason: string;
  },
): boolean {
  return (
    row.operation === wanted.operation &&
    row.restriction_id === wanted.restriction_id &&
    row.effective_at.getTime() === wanted.effective_at.getTime() &&
    row.reason === wanted.reason
  );
}

async function findByIntent(
  prisma: RestrictionDb,
  tenantId: string,
  intentId: string,
): Promise<RestrictionTransitionRecord | null> {
  return prisma.tenant_restriction_transitions.findUnique({
    where: {
      tenant_id_intent_id: { tenant_id: tenantId, intent_id: intentId },
    },
  });
}

/**
 * Applies one restrict (restrictionId omitted) or lift (restrictionId = the
 * restrict transition being lifted). Refuses a stale base_version, a second
 * open restriction, a lift with nothing open, and an intent reused with a
 * different payload. A same-intent replay with the same payload returns the
 * original row and writes nothing.
 */
export async function applyRestrictionTransition(
  prisma: RestrictionDb,
  args: {
    tenantId: string;
    actorId: string;
    restrictionId?: string;
    input: RestrictionTransitionInput;
  },
): Promise<RestrictionTransitionRecord> {
  const { tenantId, actorId, restrictionId, input } = args;
  const operation = restrictionId
    ? TENANT_RESTRICT_LIFT_OPERATION
    : TENANT_RESTRICT_OPERATION;
  const effectiveAt = new Date(input.effective_at);
  const wanted = {
    operation,
    restriction_id: restrictionId ?? null,
    effective_at: effectiveAt,
    reason: input.reason,
  };

  const tenant = await prisma.tenants.findUnique({
    where: { id: tenantId },
    select: { id: true },
  });
  if (!tenant) {
    throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');
  }

  const replay = await findByIntent(prisma, tenantId, input.intent_id);
  if (replay) {
    if (sameTransition(replay, wanted)) return replay;
    throw new DomainException(
      ErrorCode.TENANT_RESTRICTION_CONFLICT,
      'This intent was already used for a different restriction change.',
    );
  }

  if (restrictionId) {
    const target = await prisma.tenant_restriction_transitions.findFirst({
      where: {
        id: restrictionId,
        tenant_id: tenantId,
        operation: TENANT_RESTRICT_OPERATION,
      },
      select: { id: true },
    });
    if (!target) {
      throw new DomainException(
        ErrorCode.TENANT_RESTRICTION_NOT_FOUND,
        'Restriction not found for this tenant.',
      );
    }
  }

  const latest = await prisma.tenant_restriction_transitions.findFirst({
    where: { tenant_id: tenantId },
    orderBy: { version: 'desc' },
  });
  const currentVersion = latest?.version ?? 0;
  if (input.base_version !== currentVersion) {
    throw new DomainException(
      ErrorCode.TENANT_RESTRICTION_CONFLICT,
      'The restriction state changed. Reload and retry.',
      { current_version: currentVersion },
    );
  }

  const openRestriction = latest?.operation === TENANT_RESTRICT_OPERATION;
  if (operation === TENANT_RESTRICT_OPERATION && openRestriction) {
    throw new DomainException(
      ErrorCode.TENANT_RESTRICTION_CONFLICT,
      'The tenant is already restricted.',
    );
  }
  if (operation === TENANT_RESTRICT_LIFT_OPERATION) {
    if (!openRestriction || latest?.id !== restrictionId) {
      throw new DomainException(
        ErrorCode.TENANT_RESTRICTION_CONFLICT,
        'That restriction is not the one in force.',
      );
    }
  }

  try {
    // The transition and the authority generation bump commit together (FR-003).
    return await prisma.$transaction(async (tx) => {
      const row = await tx.tenant_restriction_transitions.create({
        data: {
          tenant_id: tenantId,
          version: currentVersion + 1,
          operation,
          restriction_id: restrictionId ?? null,
          effective_at: effectiveAt,
          reason: input.reason,
          actor_id: actorId,
          intent_id: input.intent_id,
        },
      });
      await bumpAuthorityGeneration(tx, tenantId);
      return row;
    });
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    // Lost a race: either a concurrent writer took this version (conflict) or
    // the same intent landed first (replay the original).
    const landed = await findByIntent(prisma, tenantId, input.intent_id);
    if (landed && sameTransition(landed, wanted)) return landed;
    throw new DomainException(
      ErrorCode.TENANT_RESTRICTION_CONFLICT,
      'The restriction state changed. Reload and retry.',
    );
  }
}
