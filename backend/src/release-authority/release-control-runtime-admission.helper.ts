import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import {
  practiceStackFindings,
  practiceStackMarked,
} from './practice-release-stack.helper';
import type { ReleaseAuthorityBootSource } from './release-authority-gate.helper';
import { releaseControlAmendmentAccepted } from './release-control-acceptance.helper';

type Env = Readonly<Record<string, string | undefined>>;

/**
 * CTO-RELEASE-CONTROL-PROPOSAL-001 / ADR-007 Amendment 4
 * (docs/architecture/ADR/ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.md):
 * accepted by the owner in chat on 2026-12-08; it takes effect outside a
 * practice runtime only when the owner's signed acceptance receipt over the
 * amendment's exact SHA-256 verifies (release-control-acceptance.helper.ts).
 * Only the owner's signing act creates that receipt; an agent never does, and
 * there is no environment switch.
 */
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
 *    target), OR the owner's signed acceptance receipt of the amendment
 *    verifies (`releaseControlAmendmentAccepted`; absent until the owner signs).
 *
 * Everything is read from the verified boot installation and the process
 * environment marker; nothing from a request. Refusal only: it installs,
 * admits, widens or signs nothing by itself.
 */
export function releaseControlRuntimeRefusal(
  boot: ReleaseAuthorityBootSource,
  env: Env,
  accepted: boolean = releaseControlAmendmentAccepted(),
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
  const verdict = verifyInstalledBootPolicy(
    policy_bytes,
    anchor_digest,
    observation,
  );
  if (!verdict.ok) return 'RELEASE_CONTROL_BOOT_UNVERIFIED';
  if (practiceStackFindings(verdict.policy, target, env).length > 0)
    return 'RELEASE_CONTROL_PRACTICE_TARGET_REFUSED';
  // With no finding, a marked runtime holds a practice policy throughout on
  // an observed practice target (practiceStackFindings refuses every other
  // combination), so the marker alone names a practice runtime here.
  if (practiceStackMarked(env)) return null;
  return accepted ? null : 'RELEASE_CONTROL_AMENDMENT_NOT_ACCEPTED';
}
