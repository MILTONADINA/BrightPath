import type { Prisma } from '@prisma/client';
import {
  PROFILE_BODY_KEYS,
  PROFILE_MANIFEST_SCHEMA,
  parseEnvelope,
} from './manifest-admission.helper';
import { verifiedPublicationBaselines } from './release-authority-baseline-selection.helper';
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
 * the target's one non-terminal cohort-free PUBLICATION-scoped profile
 * manifest (a cohort-free manifest of another scope is not a baseline and
 * neither counts nor makes it ambiguous, review F6 (i)), re-verified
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
  const revoked = await revokedKeyIds(tx, targetKey);
  const live = {
    ...policy,
    keys: policy.keys.map((k) =>
      revoked.has(k.key_id) ? { ...k, revoked: true } : k,
    ),
  };
  const baselines = await verifiedPublicationBaselines(tx, targetKey, live, {
    in: NON_TERMINAL,
  });
  return baselines.length === 1 ? baselines[0] : null;
}
