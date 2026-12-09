import { verifyBootPolicy } from './boot-policy-verifier.helper';
import {
  practiceStackFindings,
  practiceStackMarked,
} from './practice-release-stack.helper';
import type { ReleaseAuthorityBootSource } from './release-authority-gate.helper';

type Env = Readonly<Record<string, string | undefined>>;

/**
 * CTO-RELEASE-CONTROL-PROPOSAL-001 / ADR-007 Amendment 4 (DRAFT, PROPOSED):
 * the owner's signed acceptance of the release-control runtime amendment
 * (docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.draft.md).
 * No such acceptance exists, so this is false. Only the owner's signed act may
 * change it; an agent never does, and there is no environment switch.
 */
export const RELEASE_CONTROL_AMENDMENT_ACCEPTED = false;

export type ReleaseControlRuntimeRefusal =
  | 'RELEASE_CONTROL_BOOT_UNVERIFIED'
  | 'RELEASE_CONTROL_PRACTICE_TARGET_REFUSED'
  | 'RELEASE_CONTROL_AMENDMENT_NOT_ACCEPTED';

/**
 * The ONE predicate deciding whether the release-control operator authority
 * may be installed in this runtime. It answers null (installable) only for:
 *
 *  - a fully installed boot source whose policy bytes re-verify against their
 *    external anchor and the boot observation (an unverified boot never
 *    installs); and
 *  - EITHER a practice runtime (the exact TRUST-R3 marker, a practice policy
 *    throughout and an observed SELF_HOSTED practice target, with no
 *    practice-stack finding: never Vercel, never a production-identified
 *    target), OR the owner's signed acceptance of the amendment
 *    (RELEASE_CONTROL_AMENDMENT_ACCEPTED), which does not exist.
 *
 * Everything is read from the verified boot installation and the process
 * environment marker; nothing from a request. Refusal only: it installs,
 * admits, widens or signs nothing by itself.
 */
export function releaseControlRuntimeRefusal(
  boot: ReleaseAuthorityBootSource,
  env: Env,
  accepted: boolean = RELEASE_CONTROL_AMENDMENT_ACCEPTED,
): ReleaseControlRuntimeRefusal | null {
  const { policy_bytes, anchor_digest, observation, catalogue, target } = boot;
  if (
    policy_bytes === null ||
    anchor_digest === null ||
    observation === null ||
    catalogue === null ||
    target === null ||
    boot.artifact_manifest_digest === null
  )
    return 'RELEASE_CONTROL_BOOT_UNVERIFIED';
  const verdict = verifyBootPolicy(policy_bytes, anchor_digest, observation);
  if (!verdict.ok) return 'RELEASE_CONTROL_BOOT_UNVERIFIED';
  if (practiceStackFindings(verdict.policy, target, env).length > 0)
    return 'RELEASE_CONTROL_PRACTICE_TARGET_REFUSED';
  // With no finding, a marked runtime holds a practice policy throughout on
  // an observed practice target (practiceStackFindings refuses every other
  // combination), so the marker alone names a practice runtime here.
  if (practiceStackMarked(env)) return null;
  return accepted ? null : 'RELEASE_CONTROL_AMENDMENT_NOT_ACCEPTED';
}
