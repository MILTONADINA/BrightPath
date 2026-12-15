import { readFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { readBootReceiptInputs } from './boot-installation-inputs.helper';
import {
  BootObservationRefused,
  type BuildIdentity,
} from './build-artifact-identity.helper';
import {
  verifyBootInstallationReceipt,
  type BootInstallationCandidate,
} from './boot-installation-receipt.helper';
import type { BootObservation } from './boot-policy-verifier.helper';
import { verifyInstalledBootPolicy } from './installed-boot-policy.helper';
import { installedBootRuntimePins as bootRuntimePins } from './installed-boot-runtime-pins.helper';
import {
  readBootRuntimeInputs,
  type BootRuntimeInputs,
} from './boot-runtime-inputs.helper';
import { practiceStackFindings } from './practice-release-stack.helper';
import type { BootInstallationRecorder } from './release-authority-boot-installation.service';
import { isDigest, sha256Digest } from './release-authority-canonical.helper';
import type { BootPolicy } from './release-authority.types';
import {
  deploymentTargetFromEnvironment,
  uninstalledBootSource,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';

/** Only independently measured observations belong here, never policy-derived values. */
export interface ProductionBootProbe {
  observe(): BootObservation;
}

/**
 * TCB component 3 at installation: the running build's measured catalogue and
 * its admitted artifact-manifest digest, checked only after the policy and
 * receipt verify (the policy carries the ADMIT_ARTIFACT keys).
 */
export interface ProductionBuildIdentityProbe extends ProductionBootProbe {
  buildIdentity(
    policy: BootPolicy,
    observation: BootObservation,
  ): BuildIdentity;
}

export interface ProductionBootInspection {
  source: ReleaseAuthorityBootSource;
  findings: readonly string[];
}

/** A fully verified receipt that has not yet been durably recorded. */
interface VerifiedCandidate {
  bytes: string;
  anchor: string;
  policy: BootPolicy;
  observation: BootObservation;
  candidate: BootInstallationCandidate;
}

const STAGING_VARIABLES = [
  'RELEASE_BOOT_POLICY_FILE',
  'RELEASE_BOOT_POLICY_SHA256',
  'RELEASE_PROFILE_MANIFEST_FILE',
  'RELEASE_ENVIRONMENT_ID',
] as const;

type Env = Readonly<Record<string, string | undefined>>;

/**
 * ADR-007 §§2, 2a, AC-002/005/012. Public material only; no signer and no
 * staging fallback. The policy file, its digest, the boot-installation
 * receipt, its digest and the root public key are separate protected
 * installation inputs, never fields supplied by a profile/artifact manifest.
 *
 * After the pinned policy verifies, the receipt
 * `brightpath.release-boot-installation-receipt.v1` is verified (contract
 * BR-7..BR-17, CTO decisions D-AC12-1..8). This synchronous, read-only
 * inspection never consults or writes the durable anti-rollback record, so
 * even a fully valid candidate stays UNINSTALLED here with
 * `BOOT_RECEIPT_INSTALLATION_UNRECORDED`; only `installProductionBoot`
 * returns an installed source. Not a readiness or production-approval receipt.
 */
export function inspectProductionBoot(
  env: Env = process.env,
  probe?: ProductionBootProbe,
  now: () => number = Date.now,
): ProductionBootInspection {
  const verified = verifyProductionBoot(env, probe, now);
  return {
    source: uninstalledBootSource(env),
    findings:
      'findings' in verified
        ? verified.findings
        : ['BOOT_RECEIPT_INSTALLATION_UNRECORDED'],
  };
}

/**
 * D-AC12-5: the only path to an installed boot source. Everything in
 * `inspectProductionBoot` must pass AND the receipt must be recorded with a
 * strictly higher anti_rollback_version (or be the exact current receipt
 * replayed, D-AC12-8) in one serializable transaction. Before that record,
 * the probe's build identity (computed catalogue digest and admitted
 * artifact-manifest digest) must verify; a refusal records nothing. The
 * installed source carries both. V1 admits, stages and enables nothing (BR-17).
 * V2 additionally carries Amendment 4's pinned runtime inputs and installs its
 * first baseline atomically with this receipt on a measured-empty target only.
 */
export async function installProductionBoot(
  env: Env,
  probe: ProductionBuildIdentityProbe | undefined,
  recorder: BootInstallationRecorder,
  now: () => number = Date.now,
): Promise<ProductionBootInspection> {
  const verified = verifyProductionBoot(env, probe, now);
  const source = uninstalledBootSource(env);
  if ('findings' in verified) return { source, findings: verified.findings };
  const identity = measuredBuildIdentity(probe, verified);
  if (!identity.ok) return { source, findings: identity.findings };
  let runtime: BootRuntimeInputs | undefined;
  if (bootRuntimePins(verified.policy)) {
    try {
      runtime = readBootRuntimeInputs(
        env,
        verified.policy,
        verified.anchor,
        identity,
        new Date(now()),
      );
    } catch (error) {
      return {
        source,
        findings: [
          error instanceof Error
            ? error.message
            : 'BOOT_RUNTIME_INPUTS_INVALID',
        ],
      };
    }
  }
  const recorded = await recorder.record(
    verified.candidate,
    runtime?.bootstrap,
  );
  if (!recorded.ok) return { source, findings: recorded.findings };
  return {
    source: {
      ...source,
      policy_bytes: verified.bytes,
      anchor_digest: verified.anchor,
      observation: verified.observation,
      catalogue: identity.catalogue,
      artifact_manifest_digest: identity.artifact_manifest_digest,
      ...(runtime
        ? {
            observed_build: identity.observed_build,
            profile_contract: runtime.profile_contract,
          }
        : {}),
    },
    findings: [],
  };
}

function measuredBuildIdentity(
  probe: ProductionBuildIdentityProbe | undefined,
  verified: VerifiedCandidate,
): BuildIdentity {
  try {
    if (probe)
      return probe.buildIdentity(verified.policy, verified.observation);
  } catch {
    // A faulted measurement never installs (fail closed).
  }
  return { ok: false, findings: ['PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE'] };
}

function verifyProductionBoot(
  env: Env,
  probe: ProductionBootProbe | undefined,
  now: () => number,
): VerifiedCandidate | { findings: string[] } {
  const refused = (...findings: string[]) => ({ findings });
  if (
    isReleaseRestrictedRuntime(env) &&
    STAGING_VARIABLES.some((name) => env[name] !== undefined)
  ) {
    throw new Error('Staging release authority refused in restricted runtime');
  }
  const file = env.BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE;
  const anchor = env.BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST;
  if (file === undefined && anchor === undefined)
    return refused('BOOT_POLICY_NOT_INSTALLED');
  if (!file || !isAbsolute(file) || !anchor || !isDigest(anchor)) {
    return refused('PRODUCTION_BOOT_INSTALLATION_INVALID');
  }
  let bytes: string;
  try {
    bytes = readFileSync(file, 'utf8');
  } catch {
    return refused('PRODUCTION_BOOT_POLICY_UNREADABLE');
  }
  // Check the external pin before parsing or invoking any identity probe.
  if (sha256Digest(bytes) !== anchor)
    return refused('BOOT_POLICY_ANCHOR_MISMATCH');
  if (!probe) return refused('PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE');
  let observation: BootObservation;
  let verdict: ReturnType<typeof verifyInstalledBootPolicy>;
  try {
    observation = {
      ...probe.observe(),
      target: deploymentTargetFromEnvironment(env),
    };
    verdict = verifyInstalledBootPolicy(bytes, anchor, observation);
  } catch (error) {
    if (error instanceof BootObservationRefused)
      return refused(...error.findings);
    return refused('PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE');
  }
  if (!verdict.ok) return refused(...verdict.findings);
  // Practice material boots only on a stack explicitly marked as practice.
  const practice = practiceStackFindings(
    verdict.policy,
    observation.target,
    env,
  );
  if (practice.length > 0) return refused(...practice);
  const inputs = readBootReceiptInputs(env);
  if (!inputs.ok) return refused(...inputs.findings);
  const receipt = verifyBootInstallationReceipt(inputs.bytes, {
    policy: verdict.policy,
    policy_digest: verdict.policy_digest,
    anchor_digest: anchor,
    observation,
    root: inputs.root,
    now_ms: now(),
  });
  if (!receipt.ok) return refused(...receipt.findings);
  return {
    bytes,
    anchor,
    policy: verdict.policy,
    observation,
    candidate: receipt.candidate,
  };
}

export function resolveProductionBootSource(
  env: Env = process.env,
): ReleaseAuthorityBootSource {
  return inspectProductionBoot(env).source;
}
