/**
 * Feature 80 (security keys and supply chain) row proofs. Every title carries
 * the requirement id and the spec row id. Only IO boundaries (environment)
 * are set up; the units under test are the real helpers and services.
 */
import { createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import jwt from 'jsonwebtoken';
import { EncryptionService } from './encryption.service';
import { DecryptionFailedError, FieldKeyring } from './field-envelope.helper';
import {
  DATA_CLASS_ENCRYPTION_POLICIES,
  policyFor,
  policyProblems,
} from './data-class-encryption-policy';
import { assertEncryptedSearchAllowed } from './encrypted-search-guard';
import {
  checkPurposeSeparation,
  claimAuthority,
  CLIENT_CLAIM_KINDS,
  DEFAULT_PIN_POLICY,
  evaluateSbom,
  evaluateSupplyChainGate,
  formatEnvelope,
  inventoryEntryProblems,
  inventoryGaps,
  isAcceptablePinEvidence,
  legacyPlaintextAdmitted,
  parseEnvelope,
  publicPrefixViolations,
  redactSecrets,
  scanForCanaries,
  summariseCycloneDx,
  transportOutcome,
  verifyArtifactProvenance,
  verifyDeployment,
  type BuildProvenanceRecord,
  type ScannerEvidence,
  type SecretInventoryEntry,
} from './graph-security-keys-supply-chain-policy-helper';
import {
  DIGEST_KEY_PURPOSES,
  derivePurposeKey,
  purposeDigest,
  purposeKeyBindings,
  resetPurposeKeysForTest,
} from './purpose-keys.helper';
import {
  resetValidatedSecretsForTest,
  SecretNotConfiguredError,
  validatedSecret,
} from '../config/validated-secrets';
import {
  supabaseTokenSettings,
  verifySupabaseToken,
} from '../auth/supabase-token-verification.helper';
import { serverAuthorityClaims } from '../auth/native-signal-authority.helper';

const ROOT = 'feature-80-test-encryption-root-secret-0123456789';
const NOW = new Date('2026-11-20T12:00:00Z');
const hex = (c: string, n: number) => c.repeat(n);

// The canonical backend-only mount lacks .github/, scripts/ and apps/; rows reading them skip visibly there.
const itWhereRepoMounted = existsSync(resolve(__dirname, '../../../apps'))
  ? it
  : it.skip;

describe('feature 80 row proofs', () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = ROOT;
    resetValidatedSecretsForTest();
    resetPurposeKeysForTest();
  });
  afterEach(() => {
    process.env = { ...saved };
    resetValidatedSecretsForTest();
    resetPurposeKeysForTest();
  });

  // ---------------------------------------------------------------- 0425
  it('BP-BLUEPRINT-0425-001 FR-001 envelope ciphertext is plain AES-256-GCM from node:crypto, decryptable by an independent implementation, and tamper-evident', () => {
    const ring = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [{ key_id: 'k1', state: 'ACTIVE', secret: ROOT }],
    });
    const stored = ring.encrypt('medical note', 'tenant-1');
    const parsed = parseEnvelope(stored);
    if (parsed.kind !== 'ENVELOPE') throw new Error('not an envelope');
    expect(parsed.algorithm).toBe('A256GCM');
    // Independent decrypt: standard HKDF-SHA256 key + AES-256-GCM, no helper code.
    const key = Buffer.from(
      hkdfSync('sha256', ROOT, 'brightpath/FIELD_ENCRYPTION', 'k1', 32),
    );
    expect(key).toHaveLength(32);
    const raw = Buffer.from(parsed.payload, 'base64url');
    const d = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12), {
      authTagLength: 16,
    });
    d.setAAD(Buffer.from('tenant-1'));
    d.setAuthTag(raw.subarray(12, 28));
    expect(
      Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8'),
    ).toBe('medical note');
    // Authenticated: a flipped byte or wrong AAD is refused.
    const flipped = Buffer.from(raw);
    flipped[flipped.length - 1] ^= 1;
    const tampered = formatEnvelope(
      'A256GCM',
      'k1',
      flipped.toString('base64url'),
    );
    expect(() => ring.decrypt(tampered, 'tenant-1')).toThrow(
      DecryptionFailedError,
    );
    expect(() => ring.decrypt(stored, 'tenant-2')).toThrow(
      DecryptionFailedError,
    );
    // Fresh IV per call.
    expect(ring.encrypt('medical note')).not.toBe(ring.encrypt('medical note'));
  });

  it('BP-BLUEPRINT-0425-001 FR-002 every registered data class names threat, owner, store, versioning, backup, failure and recovery, and a blanked field is a problem', () => {
    expect(DATA_CLASS_ENCRYPTION_POLICIES.length).toBeGreaterThan(0);
    for (const p of DATA_CLASS_ENCRYPTION_POLICIES) {
      expect(policyProblems(p)).toEqual([]);
      expect(p.algorithm).toBe('AES-256-GCM');
      expect(policyFor(p.data_class)).toBe(p);
      // "AES-256" alone is not a design: the threat text says more than the algorithm.
      expect(p.threat.length).toBeGreaterThan('AES-256-GCM'.length);
    }
    const base = DATA_CLASS_ENCRYPTION_POLICIES[0];
    expect(policyProblems({ ...base, threat: '  ' })).toContain('threat');
    expect(policyProblems({ ...base, recovery: '' })).toContain('recovery');
    expect(policyProblems({ ...base, call_sites: [] })).toContain('call_sites');
    expect(
      policyProblems({
        ...base,
        searchable: { modes: ['EQUALITY'], leakage: ' ' },
      }),
    ).toContain('leakage');
  });

  it('BP-BLUEPRINT-0425-001 FR-003 ciphertext carries algorithm and key id; the active key encrypts and every retained version decrypts', () => {
    const v1 = 'a'.repeat(40);
    const v2 = 'b'.repeat(40);
    const before = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [{ key_id: 'v1', state: 'ACTIVE', secret: v1 }],
    });
    const oldBackup = before.encrypt('backup row');
    expect(FieldKeyring.keyIdOf(oldBackup)).toBe('v1');
    expect(oldBackup.startsWith('bp1.A256GCM.v1.')).toBe(true);
    // Rotation adds v2 as ACTIVE and keeps v1 DECRYPT_ONLY: nothing is re-encrypted in place.
    const after = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [
        { key_id: 'v1', state: 'DECRYPT_ONLY', secret: v1 },
        { key_id: 'v2', state: 'ACTIVE', secret: v2 },
      ],
    });
    expect(after.activeKeyId).toBe('v2');
    expect(FieldKeyring.keyIdOf(after.encrypt('new'))).toBe('v2');
    expect(after.decrypt(oldBackup)).toBe('backup row');
    expect(after.decrypt(after.encrypt('new'))).toBe('new');
    // A retired or never-known version no longer decrypts (typed failure).
    const retired = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [
        { key_id: 'v1', state: 'RETIRED', secret: v1 },
        { key_id: 'v2', state: 'ACTIVE', secret: v2 },
      ],
    });
    expect(() => retired.decrypt(oldBackup)).toThrow(DecryptionFailedError);
    // Exactly one active version per keyring.
    expect(
      () =>
        new FieldKeyring({
          purpose: 'FIELD_ENCRYPTION',
          versions: [
            { key_id: 'v1', state: 'ACTIVE', secret: v1 },
            { key_id: 'v2', state: 'ACTIVE', secret: v2 },
          ],
        }),
    ).toThrow(/exactly one ACTIVE/);
  });

  it('BP-BLUEPRINT-0425-001 FR-004 decryption failure is a typed error and never returns the stored value as plaintext', () => {
    const service = new EncryptionService();
    const stored = service.encrypt('secret value');
    const corrupted =
      stored.slice(0, -4) + (stored.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    for (const bad of [
      corrupted,
      'bp1.A256GCM.v1.AAAA',
      'bp1.A256GCM.zz',
      'plain legacy text!!',
      Buffer.alloc(10).toString('base64'),
    ]) {
      let thrown: unknown;
      try {
        service.decrypt(bad);
      } catch (e) {
        thrown = e;
      }
      expect(thrown).toBeInstanceOf(DecryptionFailedError);
      expect((thrown as DecryptionFailedError).code).toBe('DECRYPTION_FAILED');
      expect((thrown as Error).message).not.toContain(bad);
    }
    expect(service.decrypt(stored)).toBe('secret value');
    // The plaintext-legacy allowance is bounded: it ends by contract.
    expect(legacyPlaintextAdmitted(new Date('2026-11-21T00:00:00Z'), NOW)).toBe(
      true,
    );
    expect(legacyPlaintextAdmitted(NOW, NOW)).toBe(false);
    expect(legacyPlaintextAdmitted(new Date('2026-11-19T00:00:00Z'), NOW)).toBe(
      false,
    );
  });

  it('BP-BLUEPRINT-0425-001 FR-005 keys are separated by purpose, derived from the application root, and never from the provider JWT secret', () => {
    const keys = DIGEST_KEY_PURPOSES.map((p) =>
      derivePurposeKey(ROOT, p).toString('hex'),
    );
    expect(new Set(keys).size).toBe(DIGEST_KEY_PURPOSES.length);
    expect(
      derivePurposeKey(ROOT, DIGEST_KEY_PURPOSES[0]).equals(
        derivePurposeKey('x'.repeat(40), DIGEST_KEY_PURPOSES[0]),
      ),
    ).toBe(false);
    // The field-encryption keyring is a different key from every digest purpose.
    const fieldKey = Buffer.from(
      hkdfSync('sha256', ROOT, 'brightpath/FIELD_ENCRYPTION', 'v1', 32),
    ).toString('hex');
    expect(keys).not.toContain(fieldKey);
    // Live binding check: no provider JWT root, no reuse within one class.
    const bindings = purposeKeyBindings();
    expect(bindings.every((b) => b.root_secret_name === 'ENCRYPTION_KEY')).toBe(
      true,
    );
    const byClass = new Map<string, Set<string>>();
    for (const b of bindings)
      (
        byClass.get(b.purpose) ??
        byClass.set(b.purpose, new Set()).get(b.purpose)!
      ).add(b.root_fingerprint);
    expect(
      checkPurposeSeparation([
        {
          purpose: 'CURSOR_SIGNING',
          root_fingerprint: 'aaaaaaaaaaaa',
          root_secret_name: 'SUPABASE_JWT_SECRET',
        },
      ]),
    ).toMatchObject({ rule: 'PROVIDER_JWT_ROOT' });
    expect(
      checkPurposeSeparation([
        {
          purpose: 'FIELD_ENCRYPTION',
          root_fingerprint: 'cccccccccccc',
          root_secret_name: 'ENCRYPTION_KEY',
        },
        {
          purpose: 'TOKEN_SIGNING',
          root_fingerprint: 'cccccccccccc',
          root_secret_name: 'ENCRYPTION_KEY',
        },
      ]),
    ).toMatchObject({ rule: 'KEY_REUSED_ACROSS_PURPOSES' });
  });

  it('BP-BLUEPRINT-0425-001 FR-006 search over an encrypted data class is refused unless a blind-index design exists, through the real EncryptionService', () => {
    const service = new EncryptionService();
    for (const p of DATA_CLASS_ENCRYPTION_POLICIES) {
      expect(() =>
        service.searchEncryptedField(p.data_class, 'EQUALITY', 'needle'),
      ).toThrow('Search over this field is not permitted.');
      expect(() =>
        assertEncryptedSearchAllowed(p.data_class, 'PREFIX'),
      ).toThrow();
    }
    expect(() =>
      service.searchEncryptedField('no-such-class', 'EQUALITY', 'needle'),
    ).toThrow('Search over this field is not permitted.');
    // An allowed equality design answers with a keyed index, never the plaintext.
    const ring = new FieldKeyring({
      purpose: 'BLIND_INDEX',
      versions: [{ key_id: 'b1', state: 'ACTIVE', secret: 'c'.repeat(40) }],
    });
    const policy = {
      ...DATA_CLASS_ENCRYPTION_POLICIES[0],
      data_class: 'X',
      searchable: {
        modes: ['EQUALITY' as const],
        leakage: 'equal inputs share an index',
      },
    };
    const idx = (n: string) => {
      assertEncryptedSearchAllowed('X', 'EQUALITY', () => policy);
      return ring.macActive('X', n);
    };
    expect(idx('needle')).not.toContain('needle');
    expect(() =>
      assertEncryptedSearchAllowed('X', 'SUBSTRING', () => policy),
    ).toThrow();
  });

  // ---------------------------------------------------------------- 0428
  it('BP-BLUEPRINT-0428-001 FR-007 a secret-shaped name under a public build prefix is a violation; reviewed publishable keys are not', () => {
    expect(
      publicPrefixViolations([
        'VITE_SERVICE_ROLE_KEY',
        'NEXT_PUBLIC_ENCRYPTION_KEY',
        'VITE_API_SECRET',
        'VITE_SUPABASE_ANON_KEY',
        'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY',
        'VITE_APP_NAME',
        'SUPABASE_SERVICE_ROLE_KEY',
        'VITE_API_SECRET',
      ]),
    ).toEqual([
      'NEXT_PUBLIC_ENCRYPTION_KEY',
      'VITE_API_SECRET',
      'VITE_SERVICE_ROLE_KEY',
    ]);
  });

  it('BP-BLUEPRINT-0428-001 FR-008 a secret inventory entry must record every custody field and an approved store; a required secret with no entry is a gap', () => {
    const entry: SecretInventoryEntry = {
      name: 'ENCRYPTION_KEY',
      purpose: 'field encryption root',
      environment: 'production',
      owner: 'platform owner',
      consumers: ['backend'],
      store: 'VERCEL_ENV',
      custody_class: 'NON_REGENERABLE',
      rotation_procedure: 'add a version, backfill',
      revocation_procedure: 'retire version',
      break_glass: 'sealed copy',
      compromise_recovery: 'rotate and re-encrypt',
      rotation_limit_days: null,
    };
    expect(inventoryEntryProblems(entry)).toEqual([]);
    expect(
      inventoryEntryProblems({
        ...entry,
        owner: '',
        consumers: [],
        store: 'DOTENV_FILE',
      }),
    ).toEqual(['owner', 'consumers', 'store']);
    expect(
      inventoryEntryProblems({ ...entry, name: 'VITE_ENCRYPTION_KEY' }),
    ).toContain('public_prefix');
    expect(
      inventoryGaps(['ENCRYPTION_KEY', 'STRIPE_SECRET_KEY'], [entry]),
    ).toEqual(['STRIPE_SECRET_KEY']);
  });

  it('BP-BLUEPRINT-0428-001 FR-009 token validation uses provider signing keys, a legacy shared secret is admitted only in the dual window, and there is no backend-invented secret', async () => {
    process.env.SUPABASE_URL = 'https://feature80.supabase.co';
    process.env.SUPABASE_JWT_SECRET = 'legacy-shared-secret-value';
    process.env.AUTH_JWKS_VALIDATION = 'dual';
    expect(supabaseTokenSettings().secretOrKey).toBe(
      'legacy-shared-secret-value',
    );
    process.env.AUTH_JWKS_VALIDATION = 'enforce';
    const enforced = supabaseTokenSettings();
    expect(enforced.secretOrKey).toBeUndefined();
    expect(enforced.issuer).toBe('https://feature80.supabase.co/auth/v1');
    expect(enforced.audience).toBe('authenticated');
    // After retirement a token signed with the legacy secret is refused.
    const legacyToken = jwt.sign(
      { sub: 'u1', role: 'authenticated' },
      'legacy-shared-secret-value',
      {
        algorithm: 'HS256',
        issuer: enforced.issuer,
        audience: 'authenticated',
        expiresIn: 60,
      },
    );
    await expect(
      verifySupabaseToken(legacyToken, enforced),
    ).rejects.toBeDefined();
    // Dropping the secret entirely leaves JWKS-only verification (no invented secret).
    delete process.env.SUPABASE_JWT_SECRET;
    process.env.AUTH_JWKS_VALIDATION = 'dual';
    expect(supabaseTokenSettings().secretOrKey).toBeUndefined();
  });

  it('BP-BLUEPRINT-0428-001 FR-010 canaries are detected raw and encoded in artifacts and logs, an empty scan fails, and redaction removes configured values', () => {
    const canary = 'CANARY-' + randomBytes(12).toString('hex');
    const clean = [
      { source: 'dist/app.js', content: 'console.log("hi")' },
      { source: 'build.log', content: 'ok' },
    ];
    expect(scanForCanaries(clean, [canary])).toMatchObject({
      pass: true,
      scanned: 2,
      leaks: [],
    });
    const leaky = [
      ...clean,
      {
        source: 'dist/b64.js',
        content: `x="${Buffer.from(canary).toString('base64').replace(/=+$/, '')}"`,
      },
      { source: 'dist/hex.js', content: Buffer.from(canary).toString('hex') },
      { source: 'dist/raw.js', content: `k=${canary}` },
    ];
    const res = scanForCanaries(leaky, [canary]);
    expect(res.pass).toBe(false);
    expect(res.leaks.map((l) => l.source)).toEqual([
      'dist/b64.js',
      'dist/hex.js',
      'dist/raw.js',
    ]);
    expect(JSON.stringify(res)).not.toContain(canary);
    expect(scanForCanaries([], [canary]).pass).toBe(false);
    expect(scanForCanaries(clean, []).pass).toBe(false);
    expect(scanForCanaries(clean, ['short']).pass).toBe(false);
    const redacted = redactSecrets(
      `using ${canary} and postgres://app:hunter2pw@db/x and Bearer abc.def.ghi`,
      [canary],
    );
    expect(redacted).not.toContain(canary);
    expect(redacted).not.toContain('hunter2pw');
    expect(redacted).toContain('[REDACTED]');
  });

  it('BP-BLUEPRINT-0428-001 FR-010 rotating a server credential is picked up through the store and version contract with no code change', () => {
    const rotated = 'rotated-root-secret-' + randomBytes(16).toString('hex');
    const service = new EncryptionService();
    const oldCipher = service.encrypt('before rotation');
    const oldDigest = purposeDigest('ONBOARDING_OTP', ['123456']);
    expect(validatedSecret('ENCRYPTION_KEY')).toBe(ROOT);
    // Rotate: only the stored value changes; no code, no redeploy of logic.
    process.env.ENCRYPTION_KEY = rotated;
    resetValidatedSecretsForTest();
    resetPurposeKeysForTest();
    expect(validatedSecret('ENCRYPTION_KEY')).toBe(rotated);
    const newDigest = purposeDigest('ONBOARDING_OTP', ['123456']);
    expect(newDigest).not.toBe(oldDigest);
    expect(newDigest).toBe(purposeDigest('ONBOARDING_OTP', ['123456']));
    const rotatedService = new EncryptionService();
    expect(rotatedService.decrypt(rotatedService.encrypt('after'))).toBe(
      'after',
    );
    // Old ciphertext is carried by the version contract: the retained version
    // still decrypts when it is configured as DECRYPT_ONLY beside the new ACTIVE one.
    const v1 = 'a'.repeat(40);
    const v2 = 'b'.repeat(40);
    const stored = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [{ key_id: 'v1', state: 'ACTIVE', secret: v1 }],
    }).encrypt('kept');
    const recovered = new FieldKeyring({
      purpose: 'FIELD_ENCRYPTION',
      versions: [
        { key_id: 'v1', state: 'DECRYPT_ONLY', secret: v1 },
        { key_id: 'v2', state: 'ACTIVE', secret: v2 },
      ],
    });
    expect(recovered.decrypt(stored)).toBe('kept');
    // The rotated root alone cannot read the old ciphertext (no silent plaintext).
    expect(() => rotatedService.decrypt(oldCipher)).toThrow();
    // A missing or too-short rotated value fails closed with a typed error that names no value.
    delete process.env.ENCRYPTION_KEY;
    resetValidatedSecretsForTest();
    resetPurposeKeysForTest();
    expect(() => validatedSecret('ENCRYPTION_KEY')).toThrow(
      SecretNotConfiguredError,
    );
  });

  // ---------------------------------------------------------------- 0429
  const scanner = (over: Partial<ScannerEvidence> = {}): ScannerEvidence => ({
    scanner: 'semgrep',
    target_present: true,
    exit_status: 'OK',
    population_count: 120,
    findings: [],
    threshold: 'HIGH',
    ...over,
  });
  const exception = (over = {}) => ({
    finding_id: 'CVE-1',
    owner: 'security lead',
    compensation: 'WAF rule',
    expires_at: new Date('2026-12-31T00:00:00Z'),
    ...over,
  });

  it('BP-BLUEPRINT-0429-001 FR-011 findings at the threshold fail unless a live, owned, compensated exception covers them, and an expired exception fails', () => {
    const finding = { id: 'CVE-1', severity: 'HIGH' as const };
    expect(
      evaluateSupplyChainGate([scanner({ findings: [finding] })], [], NOW),
    ).toMatchObject({ pass: false, rule: 'FINDING_ABOVE_THRESHOLD' });
    expect(
      evaluateSupplyChainGate(
        [scanner({ findings: [{ id: 'CVE-9', severity: 'LOW' }] })],
        [],
        NOW,
      ),
    ).toMatchObject({ pass: true });
    expect(
      evaluateSupplyChainGate(
        [scanner({ findings: [finding] })],
        [exception()],
        NOW,
      ),
    ).toMatchObject({ pass: true });
    expect(
      evaluateSupplyChainGate(
        [scanner({ findings: [finding] })],
        [exception({ expires_at: new Date('2026-11-01T00:00:00Z') })],
        NOW,
      ),
    ).toMatchObject({ pass: false, rule: 'EXCEPTION_EXPIRED' });
    // An expired exception fails even when it covers nothing.
    expect(
      evaluateSupplyChainGate(
        [scanner()],
        [exception({ finding_id: 'unused', expires_at: NOW })],
        NOW,
      ),
    ).toMatchObject({ pass: false, rule: 'EXCEPTION_EXPIRED' });
    for (const bad of [
      { owner: '' },
      { compensation: ' ' },
      { expires_at: null },
    ]) {
      expect(
        evaluateSupplyChainGate(
          [scanner({ findings: [finding] })],
          [exception(bad)],
          NOW,
        ),
      ).toMatchObject({ pass: false, rule: 'EXCEPTION_INVALID' });
    }
  });

  it('BP-BLUEPRINT-0429-001 FR-012 a removed scanner target, scanner error or zero population fails instead of printing a success', () => {
    expect(
      evaluateSupplyChainGate([scanner({ target_present: false })], [], NOW),
    ).toMatchObject({ pass: false, rule: 'TARGET_MISSING' });
    expect(
      evaluateSupplyChainGate([scanner({ exit_status: 'ERROR' })], [], NOW),
    ).toMatchObject({ pass: false, rule: 'SCANNER_ERROR' });
    expect(
      evaluateSupplyChainGate([scanner({ population_count: 0 })], [], NOW),
    ).toMatchObject({ pass: false, rule: 'ZERO_POPULATION' });
    expect(
      evaluateSupplyChainGate(
        [scanner({ population_count: Number.NaN })],
        [],
        NOW,
      ),
    ).toMatchObject({ pass: false, rule: 'ZERO_POPULATION' });
    expect(evaluateSupplyChainGate([], [], NOW)).toMatchObject({
      pass: false,
      rule: 'ZERO_POPULATION',
    });
    expect(
      evaluateSupplyChainGate(
        [scanner(), scanner({ scanner: 'gitleaks', target_present: false })],
        [],
        NOW,
      ),
    ).toMatchObject({
      pass: false,
      rule: 'TARGET_MISSING',
      detail: 'gitleaks',
    });
    expect(
      evaluateSupplyChainGate(
        [scanner(), scanner({ scanner: 'trivy', population_count: 30 })],
        [],
        NOW,
      ),
    ).toEqual({ pass: true, population: 150 });
  });

  itWhereRepoMounted(
    'BP-BLUEPRINT-0429-001 FR-012 no real workflow or script ends a scanner invocation in a concealed `|| true`',
    () => {
      const repo = resolve(__dirname, '../../..');
      const read = (dir: string, ext: RegExp) => {
        const d = join(repo, dir);
        expect(existsSync(d)).toBe(true);
        return readdirSync(d)
          .filter((f) => ext.test(f) && statSync(join(d, f)).isFile())
          .map((f) => ({
            file: `${dir}/${f}`,
            text: readFileSync(join(d, f), 'utf8'),
          }));
      };
      const files = [
        ...read('.github/workflows', /\.ya?ml$/),
        ...read('scripts', /\.sh$/),
      ];
      expect(files.length).toBeGreaterThan(10);
      const scannerRe =
        /\b(semgrep|gitleaks|trivy|osv-scanner|grype|trufflehog|snyk|npm audit|pnpm audit|yarn audit)\b/;
      const concealed = (text: string) =>
        text
          .split('\n')
          .map((line, i) => ({ line: line.trim(), n: i + 1 }))
          .filter(
            ({ line }) =>
              !line.startsWith('#') &&
              scannerRe.test(line) &&
              /\|\|\s*true\s*(#.*)?$/.test(line),
          )
          .map(({ n }) => n);
      const offenders = files
        .map((f) => ({ file: f.file, lines: concealed(f.text) }))
        .filter((f) => f.lines.length > 0);
      // Known debt: scripts/security-audit.sh is an advisory local report script
      // (not a CI gate) with three pre-existing concealed `|| true` lines. The
      // allowance is exact so any new concealed invocation fails this test.
      expect(offenders).toEqual([
        { file: 'scripts/security-audit.sh', lines: [18, 20, 42] },
      ]);
      // The detector itself must catch the concealed shape.
      expect(concealed('semgrep --config x . || true')).toEqual([1]);
      expect(concealed('run: pnpm audit --prod || true  # ok')).toEqual([1]);
      expect(concealed('semgrep --config x .')).toEqual([]);
    },
  );

  // ---------------------------------------------------------------- 0430
  const record = (): BuildProvenanceRecord => ({
    source_commit: hex('a', 40),
    tree_hash: hex('b', 40),
    catalogue_digest: hex('c', 64),
    ancestry: { branch: 'dev', is_ancestor: true },
    lockfile_digests: { 'pnpm-lock.yaml': hex('d', 64) },
    toolchain: { node: 'v22.0.0' },
    generated_client_digests: { 'backend/openapi.json': hex('e', 64) },
    configuration_digest: hex('f', 64),
    artifact_digests: { portal: hex('1', 64) },
    sbom_digests: { portal: hex('2', 64) },
  });
  const candidate = () => ({
    surface: 'portal' as const,
    artifact_digest: hex('1', 64),
    tree_hash: hex('b', 40),
    catalogue_digest: hex('c', 64),
  });

  it('BP-BLUEPRINT-0430-001 FR-013 provenance binds source, lockfiles, toolchain and generated clients to a per-surface artifact by tree hash and catalogue digest', () => {
    expect(verifyArtifactProvenance(record(), candidate())).toEqual({
      accepted: true,
    });
    expect(
      verifyArtifactProvenance(record(), {
        ...candidate(),
        tree_hash: hex('9', 40),
      }),
    ).toEqual({ accepted: false, reason: 'TREE_HASH_MISMATCH' });
    expect(
      verifyArtifactProvenance(record(), {
        ...candidate(),
        catalogue_digest: hex('9', 64),
      }),
    ).toEqual({ accepted: false, reason: 'CATALOGUE_DIGEST_MISMATCH' });
    expect(
      verifyArtifactProvenance(record(), {
        ...candidate(),
        artifact_digest: hex('9', 64),
      }),
    ).toEqual({ accepted: false, reason: 'ARTIFACT_DIGEST_MISMATCH' });
    expect(
      verifyArtifactProvenance(record(), {
        ...candidate(),
        surface: 'marketing',
      }),
    ).toEqual({ accepted: false, reason: 'SURFACE_NOT_RECORDED' });
    // An incomplete record proves nothing, whichever bound input is missing.
    for (const broken of [
      { ...record(), lockfile_digests: {} },
      { ...record(), toolchain: {} },
      { ...record(), generated_client_digests: {} },
      { ...record(), configuration_digest: 'nope' },
      { ...record(), source_commit: 'abc' },
    ]) {
      expect(verifyArtifactProvenance(broken, candidate())).toEqual({
        accepted: false,
        reason: 'RECORD_INCOMPLETE',
      });
    }
    // The SBOM gate binds a CycloneDX 1.5 document to the lockfile digest.
    const doc = {
      bomFormat: 'CycloneDX',
      specVersion: '1.5',
      components: [{ name: 'a' }],
      metadata: {
        properties: [
          { name: 'brightpath:lockfile_sha256', value: hex('d', 64) },
        ],
      },
    };
    expect(evaluateSbom(summariseCycloneDx(doc), hex('d', 64))).toEqual({
      pass: true,
    });
    expect(evaluateSbom(summariseCycloneDx(doc), hex('0', 64))).toEqual({
      pass: false,
      rule: 'SBOM_LOCKFILE_MISMATCH',
    });
    expect(
      evaluateSbom(
        summariseCycloneDx({ ...doc, components: [] }),
        hex('d', 64),
      ),
    ).toEqual({ pass: false, rule: 'SBOM_EMPTY' });
  });

  it('BP-BLUEPRINT-0430-001 FR-014 a wrong-branch, unproven-ancestry or rebuilt artifact is rejected, and deployment is verified against the tested artifact after activation', () => {
    expect(
      verifyArtifactProvenance(
        { ...record(), ancestry: { branch: 'feature/x', is_ancestor: true } },
        candidate(),
      ),
    ).toEqual({ accepted: false, reason: 'BRANCH_NOT_PROTECTED' });
    expect(
      verifyArtifactProvenance(
        { ...record(), ancestry: { branch: 'main', is_ancestor: false } },
        candidate(),
      ),
    ).toEqual({ accepted: false, reason: 'ANCESTRY_UNPROVEN' });
    const deployed = {
      surface: 'portal' as const,
      healthy: true,
      artifact_digest: hex('1', 64),
      tree_hash: hex('b', 40),
      catalogue_digest: hex('c', 64),
    };
    expect(verifyDeployment(record(), deployed)).toEqual({ accepted: true });
    // A healthy response from a rebuilt artifact with the same file names is rejected.
    expect(
      verifyDeployment(record(), {
        ...deployed,
        artifact_digest: hex('7', 64),
      }),
    ).toEqual({ accepted: false, reason: 'ARTIFACT_DIGEST_MISMATCH' });
    expect(verifyDeployment(record(), { ...deployed, healthy: false })).toEqual(
      { accepted: false, reason: 'RECORD_INCOMPLETE' },
    );
    expect(
      verifyDeployment(record(), { ...deployed, tree_hash: null }),
    ).toEqual({ accepted: false, reason: 'RECORD_INCOMPLETE' });
  });

  // ------------------------------------------------------------ native TLS
  it('BP-NATIVE-TRANSPORT-TRUST-001 US-80.5 server-authority projection only: the backend transport-trust model and claim projection grant client signals no authority', () => {
    for (const chain_valid of [true, false])
      for (const hostname_valid of [true, false])
        for (const callback_accepts_invalid_chain of [true, false]) {
          const obs = {
            chain_valid,
            hostname_valid,
            callback_accepts_invalid_chain,
          };
          expect(transportOutcome(obs)).toBe(
            chain_valid && hostname_valid ? 'TRUSTED' : 'UNAVAILABLE',
          );
          expect(isAcceptablePinEvidence(obs)).toBe(false);
        }
    expect(DEFAULT_PIN_POLICY).toBe('DISABLED');
    for (const kind of CLIENT_CLAIM_KINDS)
      expect(claimAuthority(kind, 'STRONG')).toEqual({
        grants_authority: false,
        grants_telemetry_permission: false,
        grants_availability: false,
      });
    // Real server-side claim projection: hostile presence/device/root claims grant nothing.
    const projected = serverAuthorityClaims({
      sub: 'u1',
      local_presence: 'PRESENT',
      user_metadata: {
        root_jailbreak: 'NOT_ROOTED',
        device_integrity: 'STRONG',
        biometric_presence: 'PRESENT',
        display: 'x',
      },
      app_metadata: { role: 'platform_admin', tenant_id: 'attacker' },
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
    expect(projected.appMetadata).not.toHaveProperty('role');
    expect(projected.appMetadata).not.toHaveProperty('tenant_id');
    expect(projected.userMetadata).not.toHaveProperty('device_integrity');
    expect(projected.droppedClaims).toBeGreaterThan(0);
  });

  itWhereRepoMounted(
    'BP-NATIVE-TRANSPORT-TRUST-001 US-80.5 the real Dart native client enables no badCertificateCallback, keeps pinning disabled and maps an invalid certificate to a typed unavailable outcome',
    () => {
      const lib = resolve(__dirname, '../../../apps/flutter/lib');
      expect(existsSync(lib)).toBe(true);
      const dartFiles: string[] = [];
      const walk = (d: string) => {
        for (const e of readdirSync(d)) {
          const f = join(d, e);
          if (statSync(f).isDirectory()) walk(f);
          else if (f.endsWith('.dart')) dartFiles.push(f);
        }
      };
      walk(lib);
      expect(dartFiles.length).toBeGreaterThan(20);
      const code = (f: string) =>
        readFileSync(f, 'utf8')
          .split('\n')
          .filter((l) => !l.trim().startsWith('//'))
          .join('\n');
      // No production Dart file assigns or enables a bad-certificate override.
      expect(
        dartFiles.filter((f) => /badCertificateCallback/.test(code(f))),
      ).toEqual([]);
      expect(
        dartFiles.filter((f) => /allowInvalidCertificates/.test(code(f))),
      ).toEqual([]);
      const trust = code(join(lib, 'core/security/transport_trust.dart'));
      expect(trust).toMatch(/enum PinPolicy \{ disabled \}/);
      expect(trust).toMatch(/activePinPolicy = PinPolicy\.disabled/);
      expect(trust).toMatch(
        /DioExceptionType\.badCertificate[\s\S]{0,200}TransportOutcome\.unavailable[\s\S]{0,80}TransportFailureClass\.tlsUntrusted/,
      );
      expect(trust).toMatch(/mayServeCachedAsAuthoritative => false/);
      // The behavioural proof for the same row is the Dart suite
      // apps/flutter/test/core/security/transport_trust_test.dart (flutter test).
      expect(
        existsSync(
          resolve(
            __dirname,
            '../../../apps/flutter/test/core/security/transport_trust_test.dart',
          ),
        ),
      ).toBe(true);
    },
  );
});
