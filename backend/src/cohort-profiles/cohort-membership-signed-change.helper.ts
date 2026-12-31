/**
 * FR-011 receipt (PROVISIONAL): the effect id of a signed cohort change that
 * release authority has already verified and stored. Read only; nothing is
 * parsed, signed or written here. The signed body names no draft, so the
 * draft's whole content (tenant, cohort, status) is what is compared.
 */
import type { Prisma } from '@prisma/client';
import { deploymentTargetKey } from '../release-authority/release-authority.types';
import { bootControlContext } from '../release-authority/release-authority-control-context.helper';
import type { ReleaseAuthorityBootSource } from '../release-authority/release-authority-gate.helper';
import type { CohortMembershipChange } from './cohort-profile-lifecycle.port';

export const SIGNED_CHANGE_CANDIDATES_MAX = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SignedChangeReader = Pick<
  Prisma.TransactionClient,
  | 'release_authority_cohort_revisions'
  | 'release_authority_cohort_assignments'
  | 'release_authority_key_revocations'
>;

export interface InstalledTarget {
  targetKey: string;
  rolesOf: (keyId: string) => readonly string[];
}

export function installedTarget(
  boot: ReleaseAuthorityBootSource,
  now: Date,
): InstalledTarget | null {
  const context = bootControlContext(boot, process.env, now);
  if (!context) return null;
  return {
    targetKey: deploymentTargetKey(context.target),
    rolesOf: (keyId) =>
      context.policy.keys.find((k) => k.key_id === keyId)?.roles ?? [],
  };
}

export interface SignedChange {
  effect_id: string;
  committed_at: Date;
  signer_roles: string[];
}

/** The newest tenant-wide assignment, when it says what the draft says. */
async function matchingRevision(
  db: SignedChangeReader,
  targetKey: string,
  change: CohortMembershipChange,
  now: Date,
) {
  const newest = await db.release_authority_cohort_assignments.findFirst({
    where: {
      tenant_id: change.tenant_id,
      target_key: targetKey,
      school_id: null,
    },
    orderBy: { generation: 'desc' },
    select: {
      cohort_id: true,
      revision: true,
      generation: true,
      effective_to: true,
    },
  });
  if (!newest || newest.effective_to <= now) return null;
  const expected = change.status === 'ACTIVE' ? change.cohort_key : null;
  if (newest.cohort_id !== expected) return null;
  const revision = await db.release_authority_cohort_revisions.findFirst({
    where: {
      target_key: targetKey,
      cohort_id: change.cohort_key,
      revision: newest.revision,
      generation: newest.generation,
    },
    select: { effect_id: true, committed_at: true, signer_key_ids: true },
  });
  if (!revision) return null;
  const compromised = await db.release_authority_key_revocations.findFirst({
    where: {
      target_key: targetKey,
      reason: 'COMPROMISED',
      key_id: { in: revision.signer_key_ids },
    },
    select: { id: true },
  });
  return compromised ? null : revision;
}

export async function signedChangesFor(
  db: SignedChangeReader,
  target: InstalledTarget,
  change: CohortMembershipChange,
  now: Date,
): Promise<SignedChange[]> {
  const revision = await matchingRevision(db, target.targetKey, change, now);
  if (!revision) return [];
  return [
    {
      effect_id: revision.effect_id,
      committed_at: revision.committed_at,
      signer_roles: [
        ...new Set(revision.signer_key_ids.flatMap((id) => target.rolesOf(id))),
      ],
    },
  ];
}

export async function signedChangeVerifies(
  db: SignedChangeReader,
  target: InstalledTarget,
  change: CohortMembershipChange,
  effectId: string,
  now: Date,
): Promise<boolean> {
  if (!UUID.test(effectId)) return false;
  const found = await signedChangesFor(db, target, change, now);
  return found.some((c) => c.effect_id === effectId.toLowerCase());
}
