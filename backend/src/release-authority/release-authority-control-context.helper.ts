import { verifyBootPolicy } from './boot-policy-verifier.helper';
import type { AdmissionContext } from './manifest-admission.helper';
import { practiceStackFindings } from './practice-release-stack.helper';
import type { ReleaseAuthorityBootSource } from './release-authority-gate.helper';
import type { ControlContextSource } from './release-authority-operator-session.adapter';

type Env = Readonly<Record<string, string | undefined>>;

/**
 * ADR-007 §2 / D-AC12-1..5 / BR-17: the control context of the release
 * control plane is derived ONLY from the verified, durably recorded boot
 * installation (RELEASE_AUTHORITY_BOOT), never from request input. Each call
 * re-verifies the installed policy bytes against their external anchor and the
 * boot observation, and re-applies the TRUST-R3 practice-target rule, so a
 * practice policy on a production-identified target or an unverified boot
 * yields no context (fail closed).
 *
 * Deliberately NOT populated, because no accepted source names their runtime
 * origin (docs/evidence/practice-path-to-enabled-20261129.md, question 6c;
 * docs/evidence/release-control-runtime-20261208.md, OD-RUNTIME-3):
 * `observed_build` (artifact admission refuses without it) and
 * `profile_contract` (profile admission refuses without it; it is never taken
 * from a candidate declaration).
 */
export function bootControlContext(
  boot: ReleaseAuthorityBootSource,
  env: Env,
  now: Date,
): AdmissionContext | null {
  const { policy_bytes, anchor_digest, observation, catalogue, target } = boot;
  if (
    policy_bytes === null ||
    anchor_digest === null ||
    observation === null ||
    catalogue === null ||
    target === null ||
    boot.artifact_manifest_digest === null
  )
    return null;
  const verdict = verifyBootPolicy(policy_bytes, anchor_digest, observation);
  if (!verdict.ok) return null;
  if (practiceStackFindings(verdict.policy, target, env).length > 0)
    return null;
  return {
    policy: verdict.policy,
    policy_digest: verdict.policy_digest,
    target,
    catalogue_digest: catalogue.digest,
    catalogue_ids: catalogue.ids,
    now,
  };
}

/** The registered ControlContextSource over the installed boot source. */
export function bootControlContextSource(
  boot: ReleaseAuthorityBootSource,
  env: Env = process.env,
  clock: () => number = Date.now,
): ControlContextSource {
  return {
    resolve: () =>
      Promise.resolve(bootControlContext(boot, env, new Date(clock()))),
  };
}
