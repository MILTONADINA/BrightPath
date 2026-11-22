import { readFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { verifyBootPolicy, type BootObservation } from './boot-policy-verifier.helper';
import { isDigest, sha256Digest } from './release-authority-canonical.helper';
import {
  deploymentTargetFromEnvironment,
  uninstalledBootSource,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';

/** Only independently measured observations belong here, never policy-derived values. */
export interface ProductionBootProbe {
  observe(): BootObservation;
}

export interface ProductionBootInspection {
  source: ReleaseAuthorityBootSource;
  findings: readonly string[];
}

const STAGING_VARIABLES = [
  'RELEASE_BOOT_POLICY_FILE',
  'RELEASE_BOOT_POLICY_SHA256',
  'RELEASE_PROFILE_MANIFEST_FILE',
  'RELEASE_ENVIRONMENT_ID',
] as const;

/**
 * ADR-007 §§2, 2a, AC-002/005/012. Public material only; no signer and no
 * staging fallback. The file and digest are separate protected installation
 * inputs, not fields supplied by a profile/artifact manifest.
 *
 * AC-012 requires immutable receipts for every owner decision. Neither the ADR
 * nor OWNER-RELEASE-001 defines a boot-installation receipt verification
 * contract. The existing owner receipt schema covers WIDEN/ANTI_ROLLBACK only.
 * Until that contract exists, even a valid candidate remains UNINSTALLED.
 * This is deliberately not a readiness or production-approval receipt.
 */
export function inspectProductionBoot(
  env: Readonly<Record<string, string | undefined>> = process.env,
  probe?: ProductionBootProbe,
): ProductionBootInspection {
  const source = uninstalledBootSource(env);
  const refused = (...findings: string[]): ProductionBootInspection => ({ source, findings });
  if (isReleaseRestrictedRuntime(env) && STAGING_VARIABLES.some((name) => env[name] !== undefined)) {
    throw new Error('Staging release authority refused in restricted runtime');
  }
  const file = env.BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE;
  const anchor = env.BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST;
  if (file === undefined && anchor === undefined) return refused('BOOT_POLICY_NOT_INSTALLED');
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
  if (sha256Digest(bytes) !== anchor) return refused('BOOT_POLICY_ANCHOR_MISMATCH');
  if (!probe) return refused('PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE');
  let observation: BootObservation;
  try {
    observation = { ...probe.observe(), target: deploymentTargetFromEnvironment(env) };
    const verdict = verifyBootPolicy(bytes, anchor, observation);
    if (!verdict.ok) return refused(...verdict.findings);
  } catch {
    return refused('PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE');
  }
  return refused('OWNER_BOOT_RECEIPT_CONTRACT_UNSPECIFIED');
}

export function resolveProductionBootSource(
  env: Readonly<Record<string, string | undefined>> = process.env,
): ReleaseAuthorityBootSource {
  return inspectProductionBoot(env).source;
}
