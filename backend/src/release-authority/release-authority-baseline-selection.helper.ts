import type { Prisma } from '@prisma/client';
import { storedProfileStillTrusted } from './manifest-admission.helper';
import type {
  BootPolicy,
  ProfileManifestBody,
} from './release-authority.types';

/** More cohort-free rows than this is never a baseline question: it fails closed. */
const MAX_COHORT_FREE_ROWS = 64;

/**
 * ADR-007 sections 6 and 7: the baseline is the cohort-free `ENABLED`
 * `PUBLICATION` manifest, and only that. A cohort-free manifest of another
 * scope (an admissible `TENANT` or `SCHOOL` manifest is never served
 * cohort-free, D10-3) is not a baseline: it must neither count nor make the
 * baseline ambiguous (review F6 (i)).
 *
 * Reads the target's cohort-free activations in `state`, re-verifies each
 * stored body under `policy` and returns the bodies whose verified scope is
 * `PUBLICATION`. A row that does not verify (altered or unsigned bytes, a
 * revoked key, a missing manifest, no policy) cannot be shown to be of another
 * scope, so it stays in the list as `null` and the caller denies (missing,
 * corrupt or ambiguous authority denies the dependent operation). So does a
 * target with more cohort-free rows than `MAX_COHORT_FREE_ROWS`.
 */
export async function verifiedPublicationBaselines(
  tx: Prisma.TransactionClient,
  targetKey: string,
  policy: BootPolicy | null,
  state: string | { in: string[] },
): Promise<(ProfileManifestBody | null)[]> {
  const rows = await tx.release_authority_activations.findMany({
    where: { target_key: targetKey, cohort_id: null, state },
    select: { manifest_digest: true },
    orderBy: { manifest_digest: 'asc' },
    take: MAX_COHORT_FREE_ROWS + 1,
  });
  if (rows.length > MAX_COHORT_FREE_ROWS) return [null, null];
  const baselines: (ProfileManifestBody | null)[] = [];
  for (const row of rows) {
    const stored = await tx.release_authority_manifests.findUnique({
      where: { manifest_digest: row.manifest_digest },
    });
    const body =
      stored &&
      policy &&
      stored.kind === 'PROFILE' &&
      stored.target_key === targetKey
        ? storedProfileStillTrusted(
            stored.manifest_bytes,
            stored.manifest_digest,
            policy,
          )
        : null;
    if (body === null || body.scope.kind === 'PUBLICATION')
      baselines.push(body);
  }
  return baselines;
}
