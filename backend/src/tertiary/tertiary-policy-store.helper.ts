import { beforeEffect } from './tertiary-authority.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import {
  policyForTransition,
  TERTIARY_POLICY_KINDS,
  TERTIARY_TRANSITIONS,
  type SuppliedPolicyVersions,
  type TertiaryPolicyKind,
  type TertiaryPolicyRef,
  type TertiaryProfile,
  type TertiaryTransition,
} from './tertiary-policy.helper';
import { auditTertiaryRefusal } from './tertiary-db.helper';
import { scopeWhere, type TertiaryCtx } from './tertiary-scope.helper';
import type { AuditService } from '../audit/audit.service';

type PolicyReader = Pick<PrismaService, 'tertiary_policy_versions'>;

/** The current published policy per kind for this school, never a default. */
export async function loadTertiaryProfile(
  db: PolicyReader,
  ctx: TertiaryCtx,
  kinds: readonly TertiaryPolicyKind[],
): Promise<TertiaryProfile> {
  const rows = await db.tertiary_policy_versions.findMany({
    where: {
      ...scopeWhere(ctx),
      status: 'published',
      policy_kind: { in: [...kinds] },
    },
    select: {
      id: true,
      policy_kind: true,
      version_no: true,
      status: true,
      body: true,
    },
    take: TERTIARY_POLICY_KINDS.length,
  });
  const profile: TertiaryProfile = {};
  for (const row of rows) {
    profile[row.policy_kind as TertiaryPolicyKind] = {
      id: row.id,
      version_no: row.version_no,
      status: 'published',
      body: (row.body ?? {}) as Record<string, unknown>,
    };
  }
  return profile;
}

export interface TransitionPolicyDeps {
  prisma: PolicyReader;
  audit: Pick<AuditService, 'logAwait'>;
}

/**
 * Refuse the dependent transition naming the missing or stale policy (FR-001,
 * SC-002). The refusal is audited by code and policy name only.
 */
export async function requireTransitionPolicies(
  deps: TransitionPolicyDeps,
  ctx: TertiaryCtx,
  transition: TertiaryTransition,
  supplied: SuppliedPolicyVersions = {},
): Promise<Record<string, TertiaryPolicyRef>> {
  const profile = await loadTertiaryProfile(
    deps.prisma,
    ctx,
    TERTIARY_TRANSITIONS[transition],
  );
  const verdict = policyForTransition(transition, profile, supplied);
  if (verdict.ok) return verdict.policies;
  const code =
    verdict.reason === 'missing'
      ? ErrorCode.TERTIARY_POLICY_MISSING
      : ErrorCode.TERTIARY_POLICY_STALE;
  await auditTertiaryRefusal(
    deps.audit,
    ctx,
    transition,
    `${verdict.reason}:${verdict.policy}`,
  );
  throw beforeEffect(
    new DomainException(
      code,
      `The ${verdict.policy} policy is ${verdict.reason} for ${transition}`,
      { policy: verdict.policy, transition },
    ),
  );
}
