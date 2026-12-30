import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import { installedBootRuntimePins as bootRuntimePins } from './installed-boot-runtime-pins.helper';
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
 * Amendment 4 OD-RUNTIME-3: only v2 carries the independently measured build
 * and separately pinned reviewed profile contract. V1 supplies neither.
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
  const verdict = verifyInstalledBootPolicy(
    policy_bytes,
    anchor_digest,
    observation,
  );
  if (!verdict.ok) return null;
  const v2 = bootRuntimePins(verdict.policy) !== null;
  if (v2 && (!boot.observed_build || !boot.profile_contract)) return null;
  if (practiceStackFindings(verdict.policy, target, env).length > 0)
    return null;
  return {
    policy: verdict.policy,
    policy_digest: verdict.policy_digest,
    target,
    catalogue_digest: catalogue.digest,
    catalogue_ids: catalogue.ids,
    ...(v2
      ? {
          observed_build: boot.observed_build,
          profile_contract: boot.profile_contract,
        }
      : {}),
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
