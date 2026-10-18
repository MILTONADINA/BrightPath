import type { ActivationState } from './activation-state';
import type { DeploymentIdentity } from './profile-manifest';
import { type BootPolicyState, NO_TRUST_ROOT } from './release-trust';

/**
 * INV-AUTHZ-032 — every external input the release envelope reads.
 *
 * Production wiring is fixed here and reviewed by
 * `scripts/check-release-authority-readiness.mjs`: there is no trust root
 * until LB-10 provisions one, and the durable control plane (activation rows
 * and the profile generation fence) is unavailable until its migration and
 * cross-instance suite land. Platform identity only narrows: it must match a
 * signed manifest and can never enable anything by itself.
 */
export interface ControlPlaneRecord {
  /** The signed manifest envelope exactly as stored. */
  readonly signed: unknown;
  readonly state: ActivationState;
  readonly generation: number;
}

export interface ControlPlaneSnapshot {
  /** The monotonic profile generation (revocation fence) at read time. */
  readonly generation: number;
  readonly records: readonly ControlPlaneRecord[];
}

export interface ReleaseAuthoritySources {
  deploymentIdentity(): DeploymentIdentity | null;
  bootPolicy(): BootPolicyState;
  /** One consistent durable read; null means the control plane is unavailable. */
  controlPlaneSnapshot(): Promise<ControlPlaneSnapshot | null>;
  now(): Date;
}

export const RELEASE_AUTHORITY_SOURCES = Symbol('RELEASE_AUTHORITY_SOURCES');

const COMMIT_SHA = /^[0-9a-f]{40}$/;

/** Vercel system variables; any missing or malformed value means no identity. */
export function deploymentIdentityFromPlatform(
  environment: Readonly<Record<string, string | undefined>>,
): DeploymentIdentity | null {
  const vercelEnv = environment.VERCEL_ENV?.trim();
  const projectId = environment.VERCEL_PROJECT_ID?.trim();
  const commitSha = environment.VERCEL_GIT_COMMIT_SHA?.trim().toLowerCase();
  if (!vercelEnv || !projectId || !commitSha || !COMMIT_SHA.test(commitSha)) {
    return null;
  }
  return { vercelEnv, projectId, commitSha };
}

export const PRODUCTION_RELEASE_AUTHORITY_SOURCES: ReleaseAuthoritySources =
  Object.freeze({
    deploymentIdentity: () => deploymentIdentityFromPlatform(process.env),
    bootPolicy: () => NO_TRUST_ROOT,
    controlPlaneSnapshot: () => Promise.resolve(null),
    now: () => new Date(),
  });
