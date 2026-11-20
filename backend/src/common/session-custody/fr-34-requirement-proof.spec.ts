import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  evaluateCustodyClaim,
  verifyCustodyTrace,
} from './custody-claim.helper';
import {
  classifyCredentialPresentation,
  evaluateCredentialAuthority,
  evaluateCredentialChannelPolicy,
} from './credential-authority.helper';
import {
  parseSecurityProfileParameters,
  readEffectiveSecurityParameters,
  SECURITY_PARAMETER_ENV,
  SECURITY_PARAMETER_KEYS,
  type SecurityProfileVersion,
} from './security-profile.helper';
import { compareWithApprovedProfile } from './security-profile-comparison.helper';
import {
  evaluateBudget,
  identifierBudgetKey,
  readBudgetConfig,
} from './login-budget.helper';
import {
  buildLegacyInventoryReceipt,
  evaluateColumnDropReadiness,
  evaluateRetirementRehearsal,
  REHEARSAL_STEPS,
} from './legacy-credential.helper';
import { receiptDigest } from './evidence-receipt-filter.helper';
import {
  scanSourcesForRetiredFields,
  prismaModelFields,
  exposedRetiredFields,
} from './legacy-credential-scan.helper';

const BACKEND = join(__dirname, '..', '..', '..');
const NOW = new Date('2026-11-10T12:00:00Z');
const NONE = {
  landedClauseIds: [],
  acceptedThreatModelIds: [],
  acceptedAdrIds: [],
};
const claim = (status: string, evidenceIds: string[] = []) => ({
  source: 'receipt:native',
  design: 'refresh-only-secure-adapter',
  status,
  evidenceIds,
});

describe('BP-BLUEPRINT-0153-001 custody proposals', () => {
  it('BP-BLUEPRINT-0153-001 FR-001: accepted refresh-only custody fails the trace without INV-SEC-022 evidence, a proposal passes', () => {
    const rejected = verifyCustodyTrace(
      [claim('ACCEPTED', ['ADR-9', 'TM-9'])],
      NONE,
    );
    expect(rejected.ok).toBe(false);
    expect(rejected.custodyAccepted).toBe(false);
    expect(rejected.rejected[0]).toMatchObject({
      reason: 'missing_evidence',
      missing: ['clause_absent', 'threat_model_absent', 'adr_absent'],
    });
    const proposal = verifyCustodyTrace([claim('PROPOSED')], NONE);
    expect(proposal).toMatchObject({ ok: true, custodyAccepted: false });
    const full = evaluateCustodyClaim(claim('ACCEPTED', ['ADR-9', 'TM-9']), {
      landedClauseIds: ['INV-SEC-022'],
      acceptedThreatModelIds: ['TM-9'],
      acceptedAdrIds: ['ADR-9'],
    });
    expect(full.kind).toBe('accepted');
  });

  it('BP-BLUEPRINT-0153-001 FR-002: one authority per surface, no second store, cookie plus Bearer is ambiguous', () => {
    expect(
      classifyCredentialPresentation({
        hasSessionCookie: true,
        hasAuthorizationHeader: true,
      }),
    ).toBe('ambiguous');
    expect(
      classifyCredentialPresentation({
        hasSessionCookie: true,
        hasAuthorizationHeader: false,
      }),
    ).toBe('bff_session');
    expect(
      classifyCredentialPresentation({
        hasSessionCookie: false,
        hasAuthorizationHeader: true,
      }),
    ).toBe('bearer');
    expect(
      classifyCredentialPresentation({
        hasSessionCookie: false,
        hasAuthorizationHeader: false,
      }),
    ).toBe('none');
    const stores = [
      'sqlite',
      'shared_preferences',
      'logs',
      'crash_reports',
      'analytics',
      'url',
      'browser_storage',
    ];
    for (const kind of stores) {
      const v = evaluateCredentialAuthority([
        {
          surface: 'portal',
          kind: 'bff_server_session',
          location: 'bff',
          holdsProviderCredential: true,
        },
        {
          surface: 'portal',
          kind,
          location: `x/${kind}`,
          holdsProviderCredential: true,
        },
      ]);
      expect(v.ok).toBe(false);
      expect(v.violations.length).toBeGreaterThan(0);
    }
    const one = evaluateCredentialAuthority([
      {
        surface: 'portal',
        kind: 'bff_server_session',
        location: 'bff',
        holdsProviderCredential: true,
      },
    ]);
    expect(one.ok).toBe(true);
  });

  it('BP-BLUEPRINT-0153-001 FR-003: Bearer operations and native release stay disabled before custody acceptance; portal V1 is BFF_SESSION only', () => {
    const base = { custodyAccepted: false, nativeReleaseEnabled: false };
    const bearerOn = evaluateCredentialChannelPolicy({
      ...base,
      profileId: 'NATIVE_V1',
      operations: [
        { operationId: 'op.n', channels: ['BEARER'], enabled: true },
      ],
    });
    expect(bearerOn.violations).toEqual([
      { subject: 'op.n', reason: 'bearer_before_custody_accepted' },
    ]);
    const portal = evaluateCredentialChannelPolicy({
      ...base,
      profileId: 'FIRST_SCHOOL_PORTAL_V1',
      operations: [
        {
          operationId: 'op.p',
          channels: ['BFF_SESSION', 'NATIVE_BEARER'],
          enabled: false,
        },
      ],
    });
    expect(portal.ok).toBe(false);
    const clean = evaluateCredentialChannelPolicy({
      ...base,
      profileId: 'FIRST_SCHOOL_PORTAL_V1',
      operations: [
        { operationId: 'op.p', channels: ['BFF_SESSION'], enabled: true },
      ],
    });
    expect(clean.ok).toBe(true);
  });
});

describe('BP-BLUEPRINT-0156-001 versioned security parameters', () => {
  const profile = (
    over: Partial<SecurityProfileVersion> = {},
  ): SecurityProfileVersion => ({
    profileId: 'FIRST_SCHOOL_PORTAL_V1',
    version: 4,
    evidenceMaxAgeSeconds: 3600,
    parameters: {
      entries: {
        'bff.session.idle_seconds': { min: 60, max: 3600 },
        'bff.session.absolute_seconds': { min: 3600, max: 43200 },
        'bff.session.login_attempt_seconds': { min: 30, max: 300 },
        'bff.session.refresh_attempt_seconds': { min: 5, max: 30 },
        'bff.provider.timeout_ms': { allowed: [10000] },
      },
      required_provider_features: [],
    },
    ...over,
  });
  const ENV = {
    BFF_IDLE_TIMEOUT_SECONDS: '3600',
    BFF_ABSOLUTE_TIMEOUT_SECONDS: '43200',
    BFF_LOGIN_ATTEMPT_SECONDS: '300',
    BFF_REFRESH_ATTEMPT_SECONDS: '30',
    BFF_PROVIDER_TIMEOUT_MS: '10000',
  };
  const cmp = (
    env: Record<string, string>,
    p: SecurityProfileVersion | null = profile(),
  ) =>
    compareWithApprovedProfile({
      effective: readEffectiveSecurityParameters(env),
      profile: p,
      providerEvidence: [],
      now: NOW,
    });

  it('BP-BLUEPRINT-0156-001 FR-004: parameters come from environment and profile data, never a compiled default', () => {
    const empty = readEffectiveSecurityParameters({});
    for (const key of SECURITY_PARAMETER_KEYS)
      expect(empty[key]).toEqual({ value: null, origin: 'unset' });
    const set = readEffectiveSecurityParameters(ENV);
    expect(set['bff.session.idle_seconds'].value).toBe(3600);
    expect(set['bff.session.absolute_seconds'].value).toBe(43200);
    expect(set['bff.provider.timeout_ms'].value).toBe(10000);
    expect(Object.values(SECURITY_PARAMETER_ENV)).toContain(
      'BFF_IDLE_TIMEOUT_SECONDS',
    );
    const parsed = parseSecurityProfileParameters(profile().parameters);
    expect(parsed.ok).toBe(true);
    expect(
      parseSecurityProfileParameters({
        entries: { 'unknown.key': { allowed: [1] } },
      }).ok,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0156-001 FR-005: activation fails on unbound, out-of-set, unsupported feature and passes when bound', () => {
    expect(cmp(ENV).ok).toBe(true);
    expect(cmp({ ...ENV, BFF_CEREMONY_ISSUE_LIMIT: '3' }).unbound).toEqual([
      'bff.ceremony.issue_limit',
    ]);
    expect(
      cmp({ ...ENV, BFF_ABSOLUTE_TIMEOUT_SECONDS: '86400' }).outOfSet,
    ).toEqual(['bff.session.absolute_seconds']);
    const withFeature = profile({
      parameters: {
        ...profile().parameters,
        required_provider_features: ['refresh_reuse_window'],
      },
    });
    expect(cmp(ENV, withFeature).unsupportedFeatures).toEqual([
      'refresh_reuse_window',
    ]);
    expect(cmp(ENV, null).ok).toBe(false);
  });

  it('BP-BLUEPRINT-0156-001 FR-006: budgets are per identifier with coarse address ceiling, env-settable, planning values', () => {
    const env = {
      AUTH_LOGIN_IDENTIFIER_LIMIT: '5',
      AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS: '900',
      AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE: '60',
      AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE: '300',
      AUTH_CEREMONY_IDENTIFIER_LIMIT: '3',
      AUTH_CEREMONY_IDENTIFIER_WINDOW_SECONDS: '900',
      AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE: '60',
    };
    const c = readBudgetConfig(env);
    expect(c.login).toMatchObject({
      identifierLimit: 5,
      identifierWindowSeconds: 900,
      addressLimitPerMinute: 60,
      globalLimitPerMinute: 300,
    });
    expect(
      evaluateBudget('login', c, { identifier: 6, address: 1, global: 1 }),
    ).toMatchObject({ allowed: false, ceiling: 'identifier' });
    expect(
      evaluateBudget('login', c, { identifier: 5, address: 1, global: 1 })
        .allowed,
    ).toBe(true);
    const enforced = readBudgetConfig({
      ...env,
      AUTH_BUDGET_ADDRESS_MEASUREMENT_ID: 'lb-34',
    });
    const at = (address: number, global: number) =>
      evaluateBudget('login', enforced, { identifier: 1, address, global });
    expect(at(60, 1).allowed).toBe(true);
    expect(at(61, 1)).toMatchObject({ allowed: false, ceiling: 'address' });
    expect(at(1, 300).allowed).toBe(true);
    expect(at(1, 301)).toMatchObject({ allowed: false, ceiling: 'global' });
    for (const n of [1, 5, 6, 61, 301, 100000])
      expect(
        evaluateBudget('transition', enforced, {
          identifier: n,
          address: n,
          global: n,
        }).allowed,
      ).toBe(true);
    expect(
      evaluateBudget('transition', c, {
        identifier: 999,
        address: 999,
        global: 999,
      }).allowed,
    ).toBe(true);
    expect(
      evaluateBudget('login', c, { identifier: 1, address: 61, global: 1 }),
    ).toEqual({ allowed: true, addressReportOnly: true });
    const lowered = readBudgetConfig({
      ...env,
      AUTH_LOGIN_IDENTIFIER_LIMIT: '2',
    });
    expect(
      evaluateBudget('login', lowered, { identifier: 3, address: 1, global: 1 })
        .allowed,
    ).toBe(false);
    const k = identifierBudgetKey('login', 'Someone@Example.org');
    expect(JSON.stringify(k)).not.toMatch(/someone/i);
  });
});

describe('BP-LEGACY-CREDENTIAL-RETIREMENT-001 legacy credential retirement', () => {
  const CANARY = 'canary-plain-secret-34';
  it('BP-LEGACY-CREDENTIAL-RETIREMENT-001 FR-007: the inventory holds presence, ACL and counts and no secret value', () => {
    const { receipt } = buildLegacyInventoryReceipt({
      runId: '11111111-2222-4333-8444-555555555555',
      now: NOW,
      tableRlsEnabled: true,
      facts: [
        {
          column: 'password_hash',
          present: true,
          nonNullCount: 7,
          privileges: [{ grantee: 'anon', privilege: 'SELECT' }],
        },
        {
          column: 'two_factor_secret',
          present: true,
          nonNullCount: 0,
          privileges: [],
        },
      ],
      canaries: [CANARY],
    });
    expect(receipt.columns.map((c) => c.non_null_count)).toEqual([7, 0]);
    expect(receipt.threat.assessment).toBe('CLIENT_REACHABLE');
    expect(JSON.stringify(receipt)).not.toContain(CANARY);
    expect(() =>
      buildLegacyInventoryReceipt({
        runId: '11111111-2222-4333-8444-555555555555',
        now: NOW,
        tableRlsEnabled: true,
        facts: [
          {
            column: 'password_hash',
            present: true,
            nonNullCount: CANARY as unknown as number,
            privileges: [],
          },
        ],
        canaries: [CANARY],
      }),
    ).toThrow();
  });

  it('BP-LEGACY-CREDENTIAL-RETIREMENT-001 FR-008 (PARTIAL: rehearsal and readiness helpers only; the supabase quarantine migration lies outside the backend mount and is not asserted here): removal needs a rehearsal with restore, re-applied quarantine and regenerated contracts', () => {
    const steps = (order: readonly string[]) =>
      order.map((step, i) => ({
        step,
        completed_at: `2026-11-10T00:0${i}:00.000Z`,
        artifact_digest: receiptDigest({ step }),
      }));
    const green = evaluateRetirementRehearsal(steps(REHEARSAL_STEPS));
    expect(green.ok).toBe(true);
    const noContracts = evaluateRetirementRehearsal(
      steps(REHEARSAL_STEPS.filter((s) => s !== 'contracts_regenerated')),
    );
    expect(noContracts.ok).toBe(false);
    expect(noContracts.missing).toEqual(['contracts_regenerated']);
    const ready = evaluateColumnDropReadiness({
      rehearsal: green,
      verifiedBackupId: 'bk-1',
      quarantineApplied: true,
      releasesWithZeroReaders: 1,
      sourceReaderCount: 0,
    });
    expect(ready.ok).toBe(true);
    expect(
      evaluateColumnDropReadiness({
        rehearsal: noContracts,
        verifiedBackupId: 'bk-1',
        quarantineApplied: false,
        releasesWithZeroReaders: 1,
        sourceReaderCount: 0,
      }).blockers,
    ).toEqual(['rehearsal_not_green', 'quarantine_not_applied']);
  });

  it('BP-LEGACY-CREDENTIAL-RETIREMENT-001 FR-009 (backend src, schema.prisma and openapi.json always; packages/ generated TS and Dart only when the directory is reachable): no non-test backend source, Prisma model or OpenAPI contract names the retired fields', () => {
    const { readdirSync, statSync } =
      jest.requireActual<typeof import('node:fs')>('node:fs');
    const files: { path: string; content: string }[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (p.endsWith('.ts'))
          files.push({
            path: `backend/${p.slice(BACKEND.length + 1)}`,
            content: readFileSync(p, 'utf8'),
          });
      }
    };
    walk(join(BACKEND, 'src'));
    expect(files.length).toBeGreaterThan(100);
    expect(scanSourcesForRetiredFields(files)).toEqual([]);
    const schema = readFileSync(
      join(BACKEND, 'prisma', 'schema.prisma'),
      'utf8',
    );
    expect(prismaModelFields(schema, 'public_users')).toContain('email');
    expect(exposedRetiredFields(schema)).toEqual([]);
    expect(
      exposedRetiredFields(readFileSync(join(BACKEND, 'openapi.json'), 'utf8')),
    ).toEqual([]);
    expect(
      exposedRetiredFields('export interface U { password_hash: string }'),
    ).toEqual(['password_hash']);
    expect(
      scanSourcesForRetiredFields([
        {
          path: 'backend/src/a/a.service.ts',
          content: 'select: { password_hash: true }',
        },
      ]),
    ).toHaveLength(1);
  });

  const PACKAGES = join(BACKEND, '..', 'packages');
  const itIfPackages = jest
    .requireActual<typeof import('node:fs')>('node:fs')
    .existsSync(PACKAGES)
    ? it
    : it.skip;
  itIfPackages(
    'BP-LEGACY-CREDENTIAL-RETIREMENT-001 FR-009 (runs only when packages/ is reachable, skipped in the backend-only mount): generated TS and Dart packages do not expose the retired fields',
    () => {
      const { readdirSync, statSync } =
        jest.requireActual<typeof import('node:fs')>('node:fs');
      const hits: string[] = [];
      let scanned = 0;
      const walk = (dir: string) => {
        for (const name of readdirSync(dir)) {
          if (name === 'node_modules' || name === '.dart_tool') continue;
          const p = join(dir, name);
          if (statSync(p).isDirectory()) walk(p);
          else if (/\.(ts|dart|json|ya?ml)$/.test(p)) {
            scanned += 1;
            const found = exposedRetiredFields(readFileSync(p, 'utf8'));
            if (found.length) hits.push(`${p}: ${found.join(',')}`);
          }
        }
      };
      walk(join(PACKAGES, 'shared'));
      walk(join(PACKAGES, 'dart-sdk'));
      expect(scanned).toBeGreaterThan(10);
      expect(hits).toEqual([]);
    },
  );
});
