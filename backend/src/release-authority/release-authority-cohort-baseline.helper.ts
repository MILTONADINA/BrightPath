import type { Prisma } from '@prisma/client';
import {
  PROFILE_BODY_KEYS,
  PROFILE_MANIFEST_SCHEMA,
  parseEnvelope,
  storedProfileStillTrusted,
} from './manifest-admission.helper';
import { revokedKeyIds } from './release-authority-revocation.helper';
import type {
  BootPolicy,
  ProfileManifestBody,
} from './release-authority.types';

/** Activation states in which an admitted manifest is not terminal. */
const NON_TERMINAL = ['DISABLED', 'STAGED', 'ENABLED', 'SUSPENDED'];

/**
 * ADR-007 section 6 / build-list choice 5: the admitted baseline a cohort
 * candidate is checked against, read inside the admission transaction. It is
 * the target's one non-terminal cohort-free profile manifest, re-verified
 * under the current boot policy with this target's runtime-revoked keys
 * marked revoked (D-CP-7). Absent, ambiguous (two or more) or unverifiable
 * reads as null, and the admission then refuses a cohort candidate. Nothing
 * is read for a candidate that does not parse as a cohort manifest: the
 * baseline is only an input to a cohort admission.
 */
export async function admittedCohortBaseline(
  tx: Prisma.TransactionClient,
  targetKey: string,
  policy: BootPolicy,
  candidateBytes: string,
): Promise<ProfileManifestBody | null> {
  const candidate = parseEnvelope(
    candidateBytes,
    PROFILE_BODY_KEYS,
    PROFILE_MANIFEST_SCHEMA,
  );
  if (!candidate.ok || candidate.body.cohort === null) return null;
  const rows = await tx.release_authority_activations.findMany({
    where: {
      target_key: targetKey,
      cohort_id: null,
      state: { in: NON_TERMINAL },
    },
    select: { manifest_digest: true },
    orderBy: { manifest_digest: 'asc' },
    take: 2,
  });
  if (rows.length !== 1) return null;
  const stored = await tx.release_authority_manifests.findUnique({
    where: { manifest_digest: rows[0].manifest_digest },
  });
  if (!stored || stored.kind !== 'PROFILE' || stored.target_key !== targetKey)
    return null;
  const revoked = await revokedKeyIds(tx, targetKey);
  const live = {
    ...policy,
    keys: policy.keys.map((k) =>
      revoked.has(k.key_id) ? { ...k, revoked: true } : k,
    ),
  };
  return storedProfileStillTrusted(
    stored.manifest_bytes,
    stored.manifest_digest,
    live,
  );
}
