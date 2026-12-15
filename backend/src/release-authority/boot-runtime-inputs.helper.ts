import { dirname, join } from 'node:path';
import { PRE_PRINCIPAL_EXECUTION_IDS } from '../common/release-pre-principal-ids';
import { installedBootRuntimePins as bootRuntimePins } from './installed-boot-runtime-pins.helper';
import {
  readProtectedFile,
  type BuildIdentity,
} from './build-artifact-identity.helper';
import {
  admitArtifactManifest,
  admitProfileManifest,
  type AdmissionContext,
} from './manifest-admission.helper';
import { practiceStackMarked } from './practice-release-stack.helper';
import { prePrincipalResponseProven } from './pre-principal-response-evidence.helper';
import {
  hasDuplicateJsonKeys,
  sha256Digest,
} from './release-authority-canonical.helper';
import { releaseControlAmendmentAccepted } from './release-control-acceptance.helper';
import type {
  BootPolicy,
  ProfileAdmissionContract,
} from './release-authority.types';

import {
  isContractSet,
  isInstalledProfileContract,
  isProfileContract,
  selectProfileContract,
  type InstalledProfileContract,
} from './profile-contract-set.helper';

type Env = Readonly<Record<string, string | undefined>>;
export interface BootBootstrapInput {
  context: AdmissionContext;
  artifact_bytes: string;
  baseline_bytes: string;
  baseline_digest: string;
}
export interface BootRuntimeInputs {
  profile_contract: InstalledProfileContract;
  bootstrap: BootBootstrapInput;
}

/** Separate read-only installation inputs. Check their signed pins BEFORE parsing. */
function contract(file: string, pin: string): ProfileAdmissionContract;
function contract(
  file: string,
  pin: string,
  set: true,
): InstalledProfileContract;
function contract(
  file: string,
  pin: string,
  set = false,
): InstalledProfileContract {
  const input = readProtectedFile(file, 'BOOT_PROFILE_CONTRACT');
  if (!input.ok) throw new Error(input.findings[0]);
  if (sha256Digest(input.bytes) !== pin)
    throw new Error('BOOT_PROFILE_CONTRACT_DIGEST_MISMATCH');
  if (hasDuplicateJsonKeys(input.bytes))
    throw new Error('BOOT_PROFILE_CONTRACT_INVALID');
  const value: unknown = JSON.parse(input.bytes);
  if (set && isInstalledProfileContract(value)) return value;
  if (!set && isProfileContract(value)) return value;
  throw new Error('BOOT_PROFILE_CONTRACT_INVALID');
}

export function readBootRuntimeInputs(
  env: Env,
  policy: BootPolicy,
  policyDigest: string,
  identity: Extract<BuildIdentity, { ok: true }>,
  now: Date,
): BootRuntimeInputs {
  const pins = bootRuntimePins(policy);
  if (!pins || !identity.observed_build)
    throw new Error('BOOT_RUNTIME_IDENTITY_MISSING');
  if (!practiceStackMarked(env) && !releaseControlAmendmentAccepted())
    throw new Error('RELEASE_CONTROL_AMENDMENT_NOT_ACCEPTED');
  const dir = dirname(env.BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE ?? '');
  const profile = contract(
    join(dir, 'profile-contract.json'),
    pins.profile_contract_digest,
    true,
  );
  if (
    (isContractSet(profile) ? profile.contracts : [profile]).some(
      (entry) =>
        entry.artifact_manifest_digest !== identity.artifact_manifest_digest ||
        entry.catalogue_digest !== identity.catalogue.digest,
    )
  )
    throw new Error('BOOT_PROFILE_CONTRACT_BINDING_MISMATCH');
  const bootstrap = contract(
    join(dir, 'baseline-contract.json'),
    pins.bootstrap_contract_digest,
  );
  const artifact = readProtectedFile(
    env.BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE,
    'BOOT_ARTIFACT_MANIFEST',
  );
  const baseline = readProtectedFile(
    join(dir, 'baseline-profile.json'),
    'BOOT_BASELINE',
  );
  if (!artifact.ok) throw new Error(artifact.findings[0]);
  if (!baseline.ok) throw new Error(baseline.findings[0]);
  const context: AdmissionContext = {
    policy,
    policy_digest: policyDigest,
    target: policy.deployment_targets[0],
    catalogue_digest: identity.catalogue.digest,
    catalogue_ids: identity.catalogue.ids,
    observed_build: identity.observed_build,
    profile_contract: bootstrap,
    now,
  };
  const input = {
    context,
    artifact_bytes: artifact.bytes,
    baseline_bytes: baseline.bytes,
    baseline_digest: pins.bootstrap_baseline_digest,
  };
  return { profile_contract: profile, bootstrap: input };
}

/** Re-run inside the serializable transaction using its authoritative database clock. */
export function validateBootstrapInput(input: BootBootstrapInput, now: Date) {
  const ctx = { ...input.context, now };
  const artifact = admitArtifactManifest(input.artifact_bytes, ctx);
  if (!artifact.ok) throw new Error(artifact.findings[0]);
  const baseline = admitProfileManifest(
    input.baseline_bytes,
    ctx,
    new Set([artifact.receipt.manifest_digest]),
    null,
  );
  if (!baseline.ok) throw new Error(baseline.findings[0]);
  const b = baseline.body;
  if (baseline.receipt.manifest_digest !== input.baseline_digest)
    throw new Error('BOOT_BASELINE_DIGEST_MISMATCH');
  if (
    b.cohort !== null ||
    b.scope.kind !== 'PUBLICATION' ||
    b.enabled_operations.length !== PRE_PRINCIPAL_EXECUTION_IDS.length ||
    PRE_PRINCIPAL_EXECUTION_IDS.some((op) => !b.enabled_operations.includes(op))
  )
    throw new Error('BOOT_BASELINE_OPERATIONS_NOT_EXACT');
  if (
    !(Date.parse(b.effective_from) <= now.getTime()) ||
    !prePrincipalResponseProven(
      b,
      selectProfileContract(ctx.profile_contract, b.scope),
      now,
    )
  )
    throw new Error('BOOT_BASELINE_RESPONSE_UNPROVEN');
  return { artifact, baseline };
}
