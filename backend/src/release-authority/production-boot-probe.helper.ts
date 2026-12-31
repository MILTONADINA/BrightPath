/**
 * ADR-007 §2 TCB components 2 and 3, D-AC12-4: the production identity probe.
 * Every observation is measured here, never copied from policy/receipt/manifest:
 * verifier and TCB digests over this build's module bytes (map below); the
 * recomputed operation catalogue; sha256 of the protected, read-only build
 * provenance file; database `now()` skew widened by half the round trip.
 * A refused measurement throws `BootObservationRefused` with typed findings.
 */
import { readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import type { PrismaService } from '../prisma/prisma.service';
import type { BootObservation } from './boot-policy-verifier.helper';
import {
  BootObservationRefused,
  readAdmittedArtifactManifest,
  readBuildCatalogue,
  readProtectedFile,
  type BuildCatalogue,
} from './build-artifact-identity.helper';
import {
  ARTIFACT_MANIFEST_SCHEMA_DIGEST,
  PROFILE_MANIFEST_SCHEMA_DIGEST,
} from './manifest-admission.helper';
import type { ProductionBuildIdentityProbe } from './production-boot-policy.loader';
import { installedBootRuntimePins as bootRuntimePins } from './installed-boot-runtime-pins.helper';
import { measureRuntimeBuild } from './runtime-build-measurement.helper';
import {
  canonicalJson,
  sha256Digest,
} from './release-authority-canonical.helper';
import {
  RELEASE_AUTHORITY_TCB,
  type ReleaseAuthorityTcbComponent,
} from './release-authority.types';

type Env = Readonly<Record<string, string | undefined>>;

/** Module basenames (relative to this directory) measured for each TCB component. */
export const TCB_MODULES: Readonly<
  Record<ReleaseAuthorityTcbComponent, readonly string[]>
> = {
  MANIFEST_VERIFIER: [
    'installed-boot-policy.helper',
    'boot-policy-v2.helper',
    'boot-policy-v3.helper',
    'boot-policy-v4.helper',
    'installed-boot-runtime-pins.helper',
    'scheduled-control-plane.catalogue',
    'boot-policy-verifier.helper',
    'manifest-admission.helper',
    'manifest-admission.helper-shape',
    'release-authority-canonical.helper',
    'boot-installation-receipt.helper',
    'boot-installation-signer.helper',
    'owner-receipt.helper',
    // The closed PRE_PRINCIPAL list the verifier refuses baselines against.
    '../common/release-pre-principal-ids',
    'pre-principal-response-evidence.helper',
    'profile-evidence-admission.helper',
    'profile-contract-set.helper',
  ],
  BOOT_POLICY_KEY_CLOCK_READER: [
    'boot-runtime-inputs.helper',
    'release-control-acceptance.helper',
    'production-boot-policy.loader',
    'boot-installation-inputs.helper',
    'production-boot-probe.helper',
    'practice-release-stack.helper',
  ],
  ARTIFACT_CATALOGUE_IDENTITY_PROBE: [
    'runtime-build-measurement.helper',
    'build-artifact-identity.helper',
    'artifact-build-observation.helper',
  ],
  ADMISSION_ACTIVATION_CAS_ENGINE: [
    'boot-baseline-install.helper',
    'release-authority-admission.service',
    // Split out of the admission service (same code, same component): it must stay measured.
    'release-authority-admission-run.helper',
    // INV-SEC-263: the typed admission refusals the run helper value-imports are
    // part of the same engine, so they are measured too (never allowlisted).
    'release-authority-admission-failure.helper',
    'release-authority-store.service',
    'release-authority-transition.helper',
    'release-authority-boot-installation.service',
  ],
  FENCE_READER_OPERATION_GATE: [
    'release-authority-gate.service',
    'release-authority-gate.helper',
    'release-authority-response-ownership.helper',
    'release-authority-fence.helper',
    'release-authority-fence.interceptor',
    'release-authority-trust.helper',
    'profile-selector.helper',
    'scheduled-control-plane-admission.helper',
    'scheduled-run-context.helper',
    'scheduled-control-plane.service',
    'scheduled-run-receipt.helper',
    // SEC-109: emergency disable is shared policy, so measure its implementation.
    '../release-control/release-disable-state.service',
    // Amendment 6's decision inputs and refusal/credential helpers are part of
    // the signed measurement, not new entries in the unmeasured-code ratchet.
    '../common/errors/domain.exception',
    '../common/errors/error-codes',
    '../common/cron-authentication-health.helper',
    '../common/scalar-text.helper',
    '../release-catalogue/release-catalogue-binding.helper',
    '../release-catalogue/release-catalogue.entries',
    // Amendment 4 §§6–7: the authenticated prerequisite decision and its
    // value-import closure are measured, never added to the unmeasured ratchet.
    '../auth-ceremonies/authorization-snapshot.helper',
    '../auth-ceremonies/authorization-snapshot.service',
    '../auth-ceremonies/capability-decision.helper',
    // INV-AUTHZ-195: snapshot admission depends on this import-free status list.
    // Measure its bytes; adding unmeasured debt cannot substitute for a receipt.
    '../auth/account-access-status',
    '../auth/auth-hook-secret.guard',
    '../auth/bff-http-policy.helper',
    '../auth/bff-intake.gate',
    '../auth/bff-request-intake.guard',
    '../auth/bff-route-mode.decorator',
    '../auth/bff-session-authenticator',
    '../auth/bff-web-session.token',
    '../auth/jwks-validation-flag.helper',
    '../auth/leaf-school-resolution.helper',
    '../auth/mfa-session-proof.helper',
    '../auth/native-custody-session-end.helper',
    // INV-AUTHZ-350: decides which platform labels count, so it is measured,
    // with the role names and normalisation it decides by.
    '../auth/app-roles',
    '../auth/platform-operator-authority.helper',
    '../auth/request-authorization-snapshot.helper',
    '../auth/role-grants/current-school-role-grants.helper',
    '../auth/role-grants/first-school-role.catalogue',
    '../auth/role-grants/live-grant-pages.helper',
    '../auth/role-grants/role-grant.resolver',
    '../auth/role-grants/school-capability-grants.helper',
    '../auth/session-tracking.helper',
    '../auth/supabase-jwks.helper',
    '../auth/supabase-token-verification.helper',
    '../auth/tenant-active.guard',
    '../auth/web-ceremonies/ceremony-catalogue',
    '../auth/web-ceremonies/ceremony-context.helper',
    '../auth/web-ceremonies/ceremony-errors.helper',
    '../auth/web-ceremonies/mfa-binding.store',
    '../auth/web-ceremonies/web-ceremonies.token',
    '../auth/web-credentials/bff-revocation.helper',
    '../auth/web-credentials/credential-channel',
    '../auth/web-credentials/provider-session-liveness.helper',
    '../auth/web-credentials/session-elevation.policy',
    '../common/errors/error-contract-approver-rows',
    '../common/errors/error-contract-auth-sibling-rows',
    '../common/errors/error-contract-structured-details',
    '../common/errors/error-contract-v1-rows',
    '../common/errors/error-contract-wave-a1-rows',
    '../common/errors/error-contract-wave-a2-rows',
    '../common/errors/error-contract-wave-c1-rows',
    '../common/errors/error-contract-wave-b-rows',
    '../common/errors/error-contract.redaction',
    '../common/errors/error-contract.registry',
    '../common/filters/error-envelope.helper',
    '../common/graph-surface-contracts-policy-helper',
    '../common/guards/credential-channel.decorator',
    '../common/guards/credential-channel.guard',
    '../common/guards/cron-secret.guard',
    '../common/guards/preprincipal-unavailable.helper',
    '../common/guards/service-role-bearer.guard',
    '../common/guards/subscription-tenant-resolver',
    '../common/machine-refusal.helper',
    '../common/machine-route.helper',
    '../common/pending-schema.helper',
    '../common/pg-error.util',
    '../common/readonly-array.helper',
    '../common/request-identity',
    '../common/require-actor-id',
    '../common/require-tenant-id',
    '../common/run-anchored-pattern.helper',
    '../common/surface-credential-paths.helper',
    '../domain-persistence/domain-persistence-identity.helper',
    '../domain-persistence/tenant-provisioning-elevation.helper',
    '../domain-persistence/tenant-provisioning-operator.helper',
    'control-plane-boot-admission.helper',
    'control-plane-execution.helper',
    'control-plane-pending-elevation.helper',
    'control-plane-prerequisite-admission.helper',
    'control-plane-prerequisite-binding.helper',
    'release-authority-http-completion.helper',
    'release-control-runtime-admission.helper',
  ],
  CONTROL_PLANE_AUDIT_WRITER: [
    'release-authority-admission-write.helper',
    'release-authority-store-transition.helper',
    '../cohort-profiles/control-plane-audit.helper',
  ],
  DISABLE_ONLY_RECOVERY_PATH: ['release-authority-widening.helper'],
  LIVENESS_READINESS_PROBES: ['../common/health.controller'],
};

/** The catalogue shipped next to the compiled backend (backend/operation-catalogue.json). */
export const BUILD_CATALOGUE_PATH = resolve(
  __dirname,
  '..',
  '..',
  'operation-catalogue.json',
);

export interface ProductionProbeOptions {
  cataloguePath?: string;
  moduleDir?: string;
  artifactRoot?: string;
}

export async function createProductionBootProbe(
  env: Env,
  prisma: Pick<PrismaService, '$queryRaw'>,
  options: ProductionProbeOptions = {},
): Promise<ProductionBuildIdentityProbe> {
  // Nothing installed: never touch the database at boot (fail-closed anyway).
  const clockSkew =
    env.BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE === undefined
      ? null
      : await measureClockSkew(prisma);
  const moduleDir = options.moduleDir ?? __dirname;
  let catalogue: BuildCatalogue | null = null;
  return {
    observe(): BootObservation {
      const read = readBuildCatalogue(
        options.cataloguePath ?? BUILD_CATALOGUE_PATH,
      );
      if (!read.ok) throw new BootObservationRefused(read.findings);
      const provenance = readProtectedFile(
        env.BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE,
        'BOOT_BUILD_PROVENANCE',
      );
      if (!provenance.ok) throw new BootObservationRefused(provenance.findings);
      const verifier = measureModules(moduleDir, TCB_MODULES.MANIFEST_VERIFIER);
      if (verifier === null)
        throw new BootObservationRefused(['BOOT_VERIFIER_UNMEASURED']);
      catalogue = read.catalogue;
      return {
        verifier_digest: verifier,
        schema_digests: {
          artifact: ARTIFACT_MANIFEST_SCHEMA_DIGEST,
          profile: PROFILE_MANIFEST_SCHEMA_DIGEST,
        },
        // The loader overwrites the target from the protected runtime identity.
        target: null,
        tcb_digests: Object.fromEntries(
          RELEASE_AUTHORITY_TCB.map((c) => [
            c,
            measureModules(moduleDir, TCB_MODULES[c]),
          ]),
        ),
        catalogue_ids: read.catalogue.ids,
        clock_skew_ms: clockSkew,
        build_provenance_digest: sha256Digest(provenance.bytes),
      };
    },
    buildIdentity(policy, observation) {
      // Only the catalogue this probe measured may be installed.
      if (catalogue === null)
        return {
          ok: false,
          findings: ['PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE'],
        };
      const observed_build =
        bootRuntimePins(policy) && observation.build_provenance_digest
          ? measureRuntimeBuild(
              options.artifactRoot ?? resolve(moduleDir, '..'),
              observation.build_provenance_digest,
            )
          : undefined;
      const manifest = readAdmittedArtifactManifest(
        env.BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE,
        {
          policy,
          catalogue_digest: catalogue.digest,
          target: observation.target,
          build_provenance_digest: observation.build_provenance_digest,
          observed_build,
        },
      );
      if (!manifest.ok) return manifest;
      return {
        ok: true,
        catalogue,
        artifact_manifest_digest: manifest.digest,
        observed_build,
      };
    },
  };
}

/** sha256 over the canonical {module: sha256(bytes)} map; null if any module is absent. */
export function measureModules(
  dir: string,
  modules: readonly string[],
): string | null {
  const ext = extname(__filename);
  const digests: Record<string, string> = {};
  for (const name of modules) {
    try {
      digests[name] = sha256Digest(readFileSync(join(dir, `${name}${ext}`)));
    } catch {
      return null;
    }
  }
  return modules.length > 0 ? sha256Digest(canonicalJson(digests)) : null;
}

/** |authoritative - local| plus half the round trip; null when unreadable. */
export async function measureClockSkew(
  prisma: Pick<PrismaService, '$queryRaw'>,
  now: () => number = Date.now,
): Promise<number | null> {
  try {
    const before = now();
    const rows = await prisma.$queryRaw<
      { now: unknown }[]
    >`SELECT now() AS now`;
    const after = now();
    const read = rows[0]?.now;
    const authoritative = read instanceof Date ? read.getTime() : NaN;
    if (!Number.isFinite(authoritative) || after < before) return null;
    return (
      Math.abs(authoritative - (before + after) / 2) + (after - before) / 2
    );
  } catch {
    return null;
  }
}
