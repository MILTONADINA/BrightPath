/**
 * Feature 80 rows FR-015..FR-022 and the four acceptance scenarios' row
 * labels. Titles carry requirement id plus row id. Only the environment is
 * set up; the units under test are the real helpers, validated-secrets,
 * validateAppEnv and the committed backend manifest + lockfile (in-mount).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { UnauthorizedException } from '@nestjs/common';
import { validateAppEnv } from '../app-env-validation';
import {
  assertNoServerGrant,
  nativeSignalsFromClaims,
  serverAuthorityClaims,
} from '../auth/native-signal-authority.helper';
import {
  captureValidatedSecrets,
  resetValidatedSecretsForTest,
  SecretNotConfiguredError,
  validatedSecret,
} from '../config/validated-secrets';
import {
  evaluateSbom,
  summariseCycloneDx,
} from './deployment-artifact-identity.helper';
import { scrubLogText } from './log-redaction.util';
import {
  CLIENT_CLAIM_KINDS,
  DEFAULT_PIN_POLICY,
  claimAuthority,
  isAcceptablePinEvidence,
  provenanceRecordComplete,
  transportOutcome,
  verifyArtifactProvenance,
  type BuildProvenanceRecord,
  type TlsObservation,
} from './graph-security-keys-supply-chain-policy-helper';
import {
  localPresenceGrantsNothing,
  nativeSignalAuthority,
} from './graph-security-principal-threat-policy-helper';

const BOOLS = [true, false];
const observations = (): TlsObservation[] =>
  BOOLS.flatMap((chain_valid) =>
    BOOLS.flatMap((hostname_valid) =>
      BOOLS.map((callback_accepts_invalid_chain) => ({
        chain_valid,
        hostname_valid,
        callback_accepts_invalid_chain,
      })),
    ),
  );
const hex = (c: string, n: number) => c.repeat(n);

describe('feature 80 native trust rows (backend policy-model checks; Flutter client behaviour NOT proven here)', () => {
  it('BP-NATIVE-TRANSPORT-TRUST-001 FR-015 (backend policy model only, client TLS NOT_PROVEN) transportOutcome model maps an invalid chain or hostname to UNAVAILABLE', () => {
    for (const o of observations()) {
      const outcome = transportOutcome(o);
      expect(['TRUSTED', 'UNAVAILABLE', 'INDETERMINATE']).toContain(outcome);
      expect(outcome === 'TRUSTED').toBe(o.chain_valid && o.hostname_valid);
      if (!o.chain_valid || !o.hostname_valid)
        expect(outcome).toBe('UNAVAILABLE');
    }
    // A TLS failure reported by a client is only telemetry-class: it grants
    // no availability and so cannot become a cached authoritative answer.
    expect(
      claimAuthority('TLS_FAILURE', 'handshake failed').grants_availability,
    ).toBe(false);
  });

  it('BP-NATIVE-TRANSPORT-TRUST-001 FR-016 (backend policy model only, client pinning NOT_PROVEN) the policy constant is DISABLED and no observation is acceptable pin evidence', () => {
    expect(DEFAULT_PIN_POLICY).toBe('DISABLED');
    for (const o of observations())
      expect(isAcceptablePinEvidence(o)).toBe(false);
  });

  it('BP-NATIVE-TRANSPORT-TRUST-001 FR-017 (backend policy model only, Flutter badCertificateCallback absence NOT_PROVEN) the policy model ignores callback acceptance', () => {
    expect(Array.from(observations()).length).toBeGreaterThan(0);
    for (const o of observations()) {
      const withCallback = transportOutcome({
        ...o,
        callback_accepts_invalid_chain: true,
      });
      const without = transportOutcome({
        ...o,
        callback_accepts_invalid_chain: false,
      });
      expect(withCallback).toBe(without);
      if (!o.chain_valid || !o.hostname_valid) {
        expect(withCallback).toBe('UNAVAILABLE');
        expect(
          isAcceptablePinEvidence({
            ...o,
            callback_accepts_invalid_chain: true,
          }),
        ).toBe(false);
      }
    }
  });

  it('BP-NATIVE-TRANSPORT-TRUST-001 FR-019 no certificate, presence, device-risk or distribution claim manufactures authority, telemetry permission or availability', () => {
    for (const kind of CLIENT_CLAIM_KINDS)
      for (const value of ['STRONG', true, 'clean', null])
        expect(claimAuthority(kind, value)).toEqual({
          grants_authority: false,
          grants_telemetry_permission: false,
          grants_availability: false,
        });
    // Every biometric branch plus every device/distribution signal, in every token location.
    for (const result of [
      'SUCCESS',
      'CANCELLED',
      'FAILED',
      'LOCKED_OUT',
      'UNAVAILABLE',
      'UNENROLLED',
      'FACTOR_CHANGED',
    ]) {
      const projected = serverAuthorityClaims({
        sub: 'u1',
        local_presence: result,
        rooted: true,
        jailbroken: true,
        emulator: true,
        certificate_chain_valid: true,
        store: true,
        update_rolled_back: true,
        amr: [{ method: 'biometric' }, 'device', 'password'],
        app_metadata: {
          role: 'platform_admin',
          mfa: true,
          aal: 'aal2',
          provider: 'email',
        },
        user_metadata: {
          pinning: true,
          channel: 'beta',
          elevated: true,
          name: 'n',
        },
      });
      expect(projected.localPresence).toMatchObject({
        serverAuthority: false,
        serverMfa: false,
        serverElevation: false,
        telemetryPermission: false,
      });
      expect(projected.nativeSignals).toMatchObject({
        serverAuthority: false,
        telemetryPermission: false,
        availability: false,
      });
      expect(projected.amr).toEqual(['password']);
      expect(projected.appMetadata).toEqual({ provider: 'email' });
      expect(projected.userMetadata).toEqual({ name: 'n' });
      expect(projected.droppedClaims).toBeGreaterThanOrEqual(6);
    }
    // The projection fails closed if a verdict ever claimed a server grant.
    const presence = localPresenceGrantsNothing('SUCCESS');
    const signals = nativeSignalAuthority(
      nativeSignalsFromClaims([{ rooted: false, store: true }]),
    );
    expect(() => assertNoServerGrant(presence, signals)).not.toThrow();
    expect(() =>
      assertNoServerGrant(
        { ...presence, serverAuthority: true as never },
        signals,
      ),
    ).toThrow(UnauthorizedException);
    expect(() =>
      assertNoServerGrant(presence, {
        ...signals,
        availability: true as never,
      }),
    ).toThrow(UnauthorizedException);
  });
});

describe('feature 80 secrets rows', () => {
  const saved = { ...process.env };
  const ENV = {
    DATABASE_URL: 'postgres://u:p@h/db',
    SUPABASE_URL: 'https://x.invalid',
    SUPABASE_SERVICE_ROLE_KEY: 'svc-aaaa1',
    ENCRYPTION_KEY: 'enc-bbbb1',
    EVENT_FEED_CURSOR_SECRET: 'cur-cccc1',
    FRONTEND_URL: 'https://app.invalid',
  };
  beforeEach(() => resetValidatedSecretsForTest());
  afterEach(() => {
    process.env = { ...saved };
    resetValidatedSecretsForTest();
  });

  it('BP-BLUEPRINT-0428-001 FR-020 secrets come only from the validated environment, boot fails on an absent one, and values are never in errors or logs', () => {
    // Startup fails for each absent required secret, naming it but never any value.
    for (const name of [
      'ENCRYPTION_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
      'EVENT_FEED_CURSOR_SECRET',
    ]) {
      const env: Record<string, string> = { ...ENV };
      delete env[name];
      let message = '';
      try {
        validateAppEnv(env);
      } catch (e) {
        message = (e as Error).message;
      }
      expect(message).toContain(name);
      for (const v of Object.values(env)) expect(message).not.toContain(v);
    }
    // Absent at the accessor: typed error naming the variable only.
    delete process.env.ENCRYPTION_KEY;
    expect(() => validatedSecret('ENCRYPTION_KEY')).toThrow(
      SecretNotConfiguredError,
    );
    // Present at boot: the accessor serves the validated capture, not a later env mutation.
    captureValidatedSecrets(validateAppEnv(ENV));
    process.env.ENCRYPTION_KEY = 'tampered-1';
    expect(validatedSecret('ENCRYPTION_KEY')).toBe('enc-bbbb1');
    // Log scrubbing removes the configured values and their encodings.
    const line = `boot ${ENV.ENCRYPTION_KEY} b64=${Buffer.from(ENV.SUPABASE_SERVICE_ROLE_KEY).toString('base64')} ${ENV.EVENT_FEED_CURSOR_SECRET}`;
    const scrubbed = scrubLogText(line);
    for (const v of [
      ENV.ENCRYPTION_KEY,
      ENV.SUPABASE_SERVICE_ROLE_KEY,
      ENV.EVENT_FEED_CURSOR_SECRET,
    ])
      expect(scrubbed).not.toContain(v);
    expect(scrubbed).not.toContain(
      Buffer.from(ENV.SUPABASE_SERVICE_ROLE_KEY).toString('base64'),
    );
    expect(scrubbed).toContain('boot');
  });
});

describe('feature 80 supply chain rows', () => {
  type Manifest = {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
    overrides: Record<string, string | Record<string, string>>;
  };
  type Lock = { packages: Record<string, { version?: string }> };
  const root = join(__dirname, '..', '..');
  const manifest = JSON.parse(
    readFileSync(join(root, 'package.json'), 'utf8'),
  ) as Manifest;
  const lock = JSON.parse(
    readFileSync(join(root, 'package-lock.json'), 'utf8'),
  ) as Lock;

  const installed = (name: string): string[] =>
    Object.entries(lock.packages)
      .filter(([path]) => path.endsWith(`node_modules/${name}`))
      .map(([, p]) => p.version ?? '');
  const parts = (v: string): number[] => v.split('.').map(Number);
  /** Exact, ^major (or ^0.x) and <upper forms only: anything else fails loudly. */
  const satisfies = (v: string, range: string): boolean => {
    const x = parts(v);
    if (/^\d+\.\d+\.\d+$/.test(range)) return v === range;
    if (range.startsWith('<')) return x[0] < parts(range.slice(1))[0];
    if (range.startsWith('^')) {
      const r = parts(range.slice(1));
      const ge =
        x[0] > r[0] ||
        (x[0] === r[0] && (x[1] > r[1] || (x[1] === r[1] && x[2] >= r[2])));
      return x[0] === r[0] && ge && (r[0] > 0 || x[1] === r[1]);
    }
    throw new Error(`unsupported range form ${range}`);
  };

  it('BP-BLUEPRINT-0429-001 FR-021 every security override is consistent between manifest and lockfile and compatible with the declared dependency ranges', () => {
    const simple = Object.entries(manifest.overrides).filter(
      (e): e is [string, string] => typeof e[1] === 'string',
    );
    expect(simple.length).toBeGreaterThan(20);
    for (const [key, pinned] of simple) {
      const at = key.indexOf('@', 1);
      const name = at > 0 ? key.slice(0, at) : key;
      const range = at > 0 ? key.slice(at + 1) : null;
      const versions = installed(name);
      expect(versions.length).toBeGreaterThan(0);
      if (range === null) {
        // Unranged override: every unscoped install is the pinned version, except
        // where a parent-scoped override deliberately differs (recorded below).
        const scopedParents = Object.values(manifest.overrides).filter(
          (v): v is Record<string, string> =>
            typeof v === 'object' && name in v,
        );
        const allowed = new Set([pinned, ...scopedParents.map((s) => s[name])]);
        for (const v of versions)
          expect([name, v, allowed.has(v)]).toEqual([name, v, true]);
        expect(versions).toContain(pinned);
      } else {
        expect(satisfies(pinned, range)).toBe(true);
        // A ranged override may be dormant (nothing in that range installed),
        // but no installed version in range may differ from the pin.
        for (const v of versions.filter((v) => satisfies(v, range)))
          expect([key, v]).toEqual([key, pinned]);
      }
    }
    // Runtime-compatible with this manifest's own direct ranges.
    const direct = { ...manifest.dependencies, ...manifest.devDependencies };
    for (const [name, pinned] of simple.filter(([k]) => !k.includes('@', 1))) {
      const declared = direct[name];
      if (declared)
        expect([name, satisfies(pinned, declared)]).toEqual([name, true]);
    }
    // Detects a drifted override: the checker is not vacuous.
    expect(satisfies('11.1.0', '^11.0.0')).toBe(true);
    expect(satisfies('12.0.0', '^11.0.0')).toBe(false);
    expect(satisfies('1.0.0', '1.0.1')).toBe(false);
    expect(() => satisfies('1.0.0', '~1.0.0')).toThrow('unsupported');
  });

  it('BP-BLUEPRINT-0430-001 FR-022 (PARTIAL) provenance record requires an SBOM digest per artifact surface', () => {
    const rec = (): BuildProvenanceRecord => ({
      source_commit: hex('a', 40),
      tree_hash: hex('b', 40),
      catalogue_digest: hex('c', 64),
      ancestry: { branch: 'main', is_ancestor: true },
      lockfile_digests: { 'pnpm-lock.yaml': hex('d', 64) },
      toolchain: { node: 'v22' },
      generated_client_digests: { 'backend/openapi.json': hex('e', 64) },
      configuration_digest: hex('f', 64),
      artifact_digests: { portal: hex('1', 64), backend: hex('3', 64) },
      sbom_digests: { portal: hex('2', 64), backend: hex('4', 64) },
    });
    const candidate = {
      surface: 'portal' as const,
      artifact_digest: hex('1', 64),
      tree_hash: hex('b', 40),
      catalogue_digest: hex('c', 64),
    };
    expect(provenanceRecordComplete(rec())).toBe(true);
    expect(verifyArtifactProvenance(rec(), candidate)).toEqual({
      accepted: true,
    });
    for (const bad of [
      { portal: hex('2', 64) }, // backend SBOM digest absent
      {},
      { portal: hex('2', 64), backend: 'not-a-digest' },
    ]) {
      const r = { ...rec(), sbom_digests: bad };
      expect(provenanceRecordComplete(r)).toBe(false);
      expect(verifyArtifactProvenance(r, candidate)).toEqual({
        accepted: false,
        reason: 'RECORD_INCOMPLETE',
      });
    }
    // CI generator (pinned CycloneDX) and release_evidence kind=SBOM are
    // NOT proven here; only the in-backend gate verdicts are.
    const lock = hex('d', 64);
    const doc = {
      bomFormat: 'CycloneDX',
      specVersion: '1.5',
      components: [{ name: 'a' }],
      metadata: {
        properties: [{ name: 'brightpath:lockfile_sha256', value: lock }],
      },
    };
    expect(evaluateSbom(summariseCycloneDx(doc), lock)).toEqual({ pass: true });
    expect(evaluateSbom(null, lock)).toEqual({
      pass: false,
      rule: 'SBOM_MISSING',
    });
    expect(
      evaluateSbom(summariseCycloneDx({ ...doc, components: [] }), lock),
    ).toEqual({ pass: false, rule: 'SBOM_EMPTY' });
    expect(evaluateSbom(summariseCycloneDx(doc), hex('e', 64))).toEqual({
      pass: false,
      rule: 'SBOM_LOCKFILE_MISMATCH',
    });
  });
});
