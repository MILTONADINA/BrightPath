import { createHmac } from 'crypto';
import {
  ManifestContext,
  ManifestRefusal,
  RELEASE_MANIFEST_REQUIRED_FIELDS,
  RELEASE_MANIFEST_SCHEMA_VERSION,
  ReleaseManifest,
  canonicalManifest,
  missingProfileBindings,
  reconcileActivation,
  validateManifest,
} from './release-manifest-validation.helper';
import {
  BOOT_ROUTE_KINDS,
  CatalogueEntry,
  CompiledBinding,
  OPERATION_CLASSES,
  gateOperation,
  indexCatalogue,
  missingBootRouteKinds,
  revalidateAtEffectTime,
  validateCatalogue,
  validateCatalogueEntry,
} from './release-operation-catalogue.helper';
import {
  BootPolicy,
  TCB_COMPONENTS,
  TCB_FAULTS,
  TcbComponent,
  TcbFault,
  TcbObservation,
  availableControlActions,
  contentAddress,
  decideActivation,
  establishTcb,
} from './release-tcb.helper';
import {
  LEGACY_GENERIC_SYNC_OPERATION_IDS,
  legacyGenericSyncVerdict,
} from './graph-typed-offline-policy-helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue/release-catalogue-gate.helper';

/**
 * Feature 39 row proofs (FR-004..FR-013). One title per row carries both the
 * requirement id and the row label; each runs the real helper, mocking nothing.
 */

// Isolated test identities only (FR-004): HMAC stands in for a signature.
const TEST_SECRETS: Record<string, string> = {
  'test-k1': 'iso-1',
  'test-k2': 'iso-2',
};
const sign = (keyId: string, canonical: string) =>
  createHmac('sha256', TEST_SECRETS[keyId] ?? 'x')
    .update(canonical)
    .digest('hex');

const NOW = new Date('2026-11-10T12:00:00Z');

function baseManifest(): ReleaseManifest {
  const m: ReleaseManifest = {
    schema_version: RELEASE_MANIFEST_SCHEMA_VERSION,
    manifest_id: 'm-2',
    generation: 2,
    environment: 'test',
    tenant_ids: ['t1'],
    artifact_digest: 'sha256:art',
    catalogue_digest: 'sha256:cat',
    config_digest: 'sha256:cfg',
    requirements: [
      {
        requirement_id: 'R1',
        operation_ids: ['op.a.read'],
        dependencies: [],
        evidence: [
          {
            ref: 'e1',
            observed_at: '2026-11-01T00:00:00Z',
            expires_at: '2026-12-01T00:00:00Z',
          },
        ],
      },
      {
        requirement_id: 'R2',
        operation_ids: ['op.b.write'],
        dependencies: ['R1'],
        evidence: [],
      },
    ],
    activate_operation_ids: ['op.a.read', 'op.b.write'],
    profile: {
      jurisdiction: 'XX',
      institution: 'school-1',
      locale: 'en',
      device: 'portal',
      identity: 'bff',
      provider: 'none',
      journey_owner: 'owner',
      data_owner: 'school',
    },
    effective_from: '2026-11-01T00:00:00Z',
    effective_to: '2026-12-01T00:00:00Z',
    authority: { authority_id: 'auth-1', expires_at: '2026-12-01T00:00:00Z' },
    signatures: [],
  };
  return signed(m);
}

function signed(m: ReleaseManifest, keys = ['test-k1']): ReleaseManifest {
  const unsigned = { ...m, signatures: [] };
  const c = canonicalManifest(unsigned);
  return {
    ...m,
    signatures: keys.map((k) => ({ key_id: k, signature: sign(k, c) })),
  };
}

function ctx(over: Partial<ManifestContext> = {}): ManifestContext {
  return {
    now: NOW,
    expected_artifact_digest: 'sha256:art',
    expected_catalogue_digest: 'sha256:cat',
    expected_config_digest: 'sha256:cfg',
    expected_environment: 'test',
    expected_tenant_id: 't1',
    required_requirement_ids: ['R1', 'R2'],
    catalogue_ids: new Set(['op.a.read', 'op.b.write']),
    keys: new Map([
      [
        'test-k1',
        { key_id: 'test-k1', identity_class: 'TEST_ISOLATED', revoked: false },
      ],
      [
        'test-k2',
        { key_id: 'test-k2', identity_class: 'TEST_ISOLATED', revoked: false },
      ],
      [
        'prod-k',
        { key_id: 'prod-k', identity_class: 'PRODUCTION', revoked: false },
      ],
    ]),
    revoked_authorities: new Set(),
    quorum: 1,
    current_generation: 1,
    seen_manifest_ids: new Set(['m-1']),
    audit_receipt_retainable: true,
    production_admission_accepted: false,
    verify: (k, s, c) => sign(k, c) === s,
    ...over,
  };
}

const reasons = (m: ReleaseManifest, c = ctx()) =>
  validateManifest(m, c).refusals.map((r) => r.reason);

const ARTIFACT = 'backend@sha256:test-artifact';

function entry(
  id: string,
  binding: string,
  over: Partial<CatalogueEntry> = {},
): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: ARTIFACT,
    binding,
    client_versions: ['portal@1'],
    requirement_id: 'BP-RELEASE-OPERATIONS-001',
    acceptance_ids: ['BP-RELEASE-AC-005'],
    scope_kind: 'TENANT_SCHOOL',
    dependencies: [],
    data_class: 'internal',
    effect_class: 'NONE',
    idempotency: 'NONE',
    gates: ['profile'],
    audit_policy: 'deny-audited',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'runbook:emergency-disable',
    purpose: 'read attendance',
    resource_scope: 'tenant+school',
    duty_separation: 'none-required',
    projection: 'attendance.summary',
    effect_time_revalidation: ['ENTITLEMENT', 'PROFILE'],
    semantic_digest: `d:${id}`,
    ...over,
  };
}

const bootEntries = BOOT_ROUTE_KINDS.map((kind, i) =>
  entry(`boot.meta.${kind.toLowerCase()}`, `GET /boot/${i}`, {
    operation_class: 'PUBLIC',
    boot_route_kind: kind,
    boot_rule: 'TCB_ONLY',
    scope_kind: 'CONTROL_PLANE',
  }),
);

function compiledOf(entries: CatalogueEntry[]): CompiledBinding[] {
  return entries.map((e) => ({
    binding: e.binding,
    artifact_member: e.artifact_member,
  }));
}

const digests = Object.fromEntries(
  TCB_COMPONENTS.map((c) => [c, contentAddress(`component:${c}`)]),
) as Record<TcbComponent, string>;
const DISABLE = contentAddress('local-disable-policy');

const policy: BootPolicy = {
  root_id: 'test-root',
  source: 'APPROVED_ROOT',
  component_digests: digests,
  local_disable_policy_digest: DISABLE,
  max_clock_skew_ms: 30_000,
};

function healthy(): TcbObservation {
  return {
    components: TCB_COMPONENTS.map((c) => ({
      component: c,
      digest: digests[c],
      reachable: true,
      permitted: true,
      response_received: true,
    })),
    clock_skew_ms: 10,
    local_disable_policy_digest: DISABLE,
  };
}

function inject(component: TcbComponent, fault: TcbFault): TcbObservation {
  const o = healthy();
  if (fault === 'CLOCK_SKEWED')
    return {
      ...o,
      clock_skew_ms: component === 'CLOCK_SOURCE' ? null : 120_000,
    };
  return {
    ...o,
    components: o.components.flatMap((c) => {
      if (c.component !== component) return [c];
      if (fault === 'REMOVED') return [];
      if (fault === 'CORRUPTED')
        return [{ ...c, digest: contentAddress('tampered') }];
      if (fault === 'DENIED') return [{ ...c, permitted: false }];
      return [{ ...c, response_received: false }];
    }),
  };
}

const MANIFEST = 'BP-RELEASE-MANIFEST-001';
const OPERATIONS = 'BP-RELEASE-OPERATIONS-001';
const TCB = 'BP-RELEASE-TCB-001';

describe('feature 39 release manifest rows', () => {
  it(`${MANIFEST} FR-004: a complete test-signed manifest validates, a missing schema field or a production identity is refused`, () => {
    expect(validateManifest(baseManifest(), ctx())).toEqual({
      ok: true,
      refusals: [],
    });
    for (const field of RELEASE_MANIFEST_REQUIRED_FIELDS) {
      const m = { ...baseManifest() } as unknown as Record<string, unknown>;
      delete m[field];
      expect(reasons(m as unknown as ReleaseManifest)).toContain(
        'SCHEMA_INVALID',
      );
    }
    const prod = {
      ...baseManifest(),
      signatures: [{ key_id: 'prod-k', signature: 'any' }],
    };
    expect(reasons(prod)).toContain('PRODUCTION_IDENTITY_NOT_ACCEPTED');
    expect(
      validateManifest(
        prod,
        ctx({ production_admission_accepted: true }),
      ).refusals.map((r) => r.reason),
    ).not.toContain('PRODUCTION_IDENTITY_NOT_ACCEPTED');
  });

  it(`${MANIFEST} FR-005: each listed defect is refused with its own reason and a lost response reconciles without reapplying`, () => {
    const b = baseManifest();
    const cases: [ManifestRefusal, ReleaseManifest, ManifestContext][] = [
      [
        'MISSING_REQUIREMENT',
        b,
        ctx({ required_requirement_ids: ['R1', 'R2', 'R3'] }),
      ],
      [
        'DUPLICATE_REQUIREMENT',
        signed({ ...b, requirements: [...b.requirements, b.requirements[0]] }),
        ctx(),
      ],
      [
        'UNKNOWN_DEPENDENCY',
        signed({
          ...b,
          requirements: [
            b.requirements[0],
            { ...b.requirements[1], dependencies: ['R9'] },
          ],
        }),
        ctx(),
      ],
      ['STALE_CONFIGURATION', b, ctx({ expected_config_digest: 'sha256:new' })],
      ['WRONG_ARTIFACT', b, ctx({ expected_artifact_digest: 'sha256:other' })],
      ['WRONG_TENANT', b, ctx({ expected_tenant_id: 't2' })],
      [
        'EXPIRED_AUTHORITY',
        signed({
          ...b,
          authority: {
            authority_id: 'auth-1',
            expires_at: '2026-11-01T00:00:00Z',
          },
        }),
        ctx(),
      ],
      [
        'BAD_SIGNATURE',
        { ...b, signatures: [{ key_id: 'test-k1', signature: 'forged' }] },
        ctx(),
      ],
      [
        'UNKNOWN_KEY',
        { ...b, signatures: [{ key_id: 'ghost', signature: 'x' }] },
        ctx(),
      ],
      ['DOWNGRADE', b, ctx({ current_generation: 2 })],
      ['REPLAY', b, ctx({ seen_manifest_ids: new Set(['m-2']) })],
      [
        'PARTIAL_ACTIVATION',
        signed({ ...b, activate_operation_ids: ['op.a.read'] }),
        ctx(),
      ],
      [
        'AUDIT_RECEIPT_UNRETAINABLE',
        b,
        ctx({ audit_receipt_retainable: false }),
      ],
    ];
    for (const [reason, m, c] of cases) {
      const v = validateManifest(m, c);
      expect({ reason, ok: v.ok }).toEqual({ reason, ok: false });
      expect(v.refusals.map((r) => r.reason)).toContain(reason);
    }
    const committed = new Map([
      ['i-1', { request_digest: 'd1', generation: 2, manifest_id: 'm-2' }],
    ]);
    const retry = {
      intent_id: 'i-1',
      request_digest: 'd1',
      manifest_id: 'm-2',
      target_generation: 2,
      expected_prior_generation: 1,
    };
    expect(
      reconcileActivation(
        { generation: 2, manifest_id: 'm-2', committed_intents: committed },
        retry,
      ),
    ).toEqual({
      outcome: 'ALREADY_COMMITTED',
      generation: 2,
      manifest_id: 'm-2',
    });
    expect(
      reconcileActivation(
        { generation: 1, manifest_id: 'm-1', committed_intents: new Map() },
        retry,
      ),
    ).toEqual({ outcome: 'APPLY' });
  });

  it(`${MANIFEST} FR-006: a profile missing a binding cannot activate and a manifest cannot choose its own root or bootstrap exceptions`, () => {
    for (const binding of [
      'jurisdiction',
      'institution',
      'locale',
      'device',
      'identity',
      'provider',
      'journey_owner',
      'data_owner',
    ] as const) {
      const b = baseManifest();
      const m = signed({ ...b, profile: { ...b.profile, [binding]: '' } });
      expect(missingProfileBindings(m)).toEqual([binding]);
      expect(validateManifest(m, ctx()).ok).toBe(false);
    }
    const b = baseManifest();
    expect(reasons(signed({ ...b, trusted_root: 'mine' }))).toContain(
      'SELF_CHOSEN_ROOT',
    );
    expect(
      reasons(signed({ ...b, bootstrap_exceptions: ['/sync'] })),
    ).toContain('SELF_CHOSEN_BOOTSTRAP_EXCEPTION');
  });
});

describe('feature 39 operation catalogue rows', () => {
  const a = entry('op.att.read', 'GET /attendance/:id');
  const b = entry('op.att.list', 'GET /attendance');
  const reqRow = (e: CatalogueEntry) => ({ ...e, requirement_id: OPERATIONS });

  it(`${OPERATIONS} FR-007: every operation class gets one immutable id mapped to its artifact member and the shipped catalogue is complete`, () => {
    const entries = OPERATION_CLASSES.map((cls, i) =>
      entry(`op.class.c${i}`, `POST /op/${i}`, {
        operation_class: cls,
        boot_route_kind: BOOT_ROUTE_KINDS[i % BOOT_ROUTE_KINDS.length],
        boot_rule:
          cls === 'PROVIDER_CALLBACK'
            ? 'PROVIDER_AUTHENTICATED'
            : 'MANIFEST_ADMITTED',
        ...(cls === 'PROVIDER_CALLBACK'
          ? {
              idempotency: 'INTENT_ID' as const,
              effect_class: 'ZERO_OR_ONE' as const,
              gates: ['profile', 'tenant-correlation'],
            }
          : {}),
      }),
    );
    expect(
      validateCatalogue(entries, compiledOf(entries), [ARTIFACT]),
    ).toMatchObject({ ok: true, findings: [] });
    expect(
      validateCatalogueEntry(entry('Sync', 'POST /sync/x')).map(
        (f) => f.detail,
      ),
    ).toContain('catalogue_operation_id');
    const ids = RELEASE_CATALOGUE_ENTRIES.map((e) => e.catalogue_operation_id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of RELEASE_CATALOGUE_ENTRIES)
      expect(validateCatalogueEntry(e)).toEqual([]);
  });

  it(`${OPERATIONS} FR-008: missing, duplicate, family-only, wrong-artifact and cyclic mappings fail closed and a neighbouring route inherits nothing`, () => {
    expect(
      validateCatalogue([a], compiledOf([a, b]), [ARTIFACT]).findings,
    ).toContainEqual({ defect: 'MISSING_MAPPING', subject: b.binding });
    expect(
      validateCatalogue([a, { ...a }], compiledOf([a]), [
        ARTIFACT,
      ]).findings.map((f) => f.defect),
    ).toEqual(expect.arrayContaining(['DUPLICATE_ID', 'DUPLICATE_BINDING']));
    const family = entry('op.att.family', 'GET /attendance/*');
    const wrong = entry('op.att.other', 'GET /other', {
      artifact_member: 'portal@x',
    });
    expect(
      validateCatalogue([a, family, wrong], compiledOf([a]), [
        ARTIFACT,
      ]).findings.map((f) => f.defect),
    ).toEqual(
      expect.arrayContaining([
        'UNRECOGNIZED_BINDING',
        'FAMILY_ONLY_BINDING',
        'WRONG_ARTIFACT',
      ]),
    );
    const x = entry('op.dep.x', 'GET /x', { dependencies: ['op.dep.y'] });
    const y = entry('op.dep.y', 'GET /y', { dependencies: ['op.dep.x'] });
    expect(
      validateCatalogue([x, y], compiledOf([x, y]), [ARTIFACT]).findings.map(
        (f) => f.defect,
      ),
    ).toContain('CYCLIC_DEPENDENCY');
    const verdict = gateOperation({
      binding: 'GET /attendance/:id/export',
      catalogue: indexCatalogue([a]),
      admitted: new Set([a.catalogue_operation_id]),
    });
    expect(verdict).toEqual({
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'UNLISTED_BINDING',
    });
  });

  it(`${OPERATIONS} FR-009: each entry declares its authorization contract and a revoked gate after queueing denies before the effect`, () => {
    for (const field of [
      'purpose',
      'resource_scope',
      'duty_separation',
      'projection',
    ] as const) {
      expect(
        validateCatalogueEntry(
          reqRow(entry('op.x.y', 'GET /x', { [field]: '' })),
        ),
      ).toContainEqual({
        defect: 'MISSING_AUTHORIZATION_CONTRACT',
        subject: 'op.x.y',
        detail: field,
      });
    }
    const facts = {
      entitlement_valid: true,
      relationship_valid: true,
      profile_valid: true,
      provider_gate_open: true,
      effect_initiated: false,
    };
    const pay = entry('op.pay.start', 'POST /pay', {
      effect_time_revalidation: ['ENTITLEMENT', 'PROVIDER_GATE'],
    });
    expect(revalidateAtEffectTime(pay, facts)).toEqual({ decision: 'PROCEED' });
    expect(
      revalidateAtEffectTime(pay, { ...facts, entitlement_valid: false }),
    ).toEqual({ decision: 'DENY_BEFORE_EFFECT', failed: ['ENTITLEMENT'] });
    const reconcile = entry('op.pay.reconcile', 'POST /pay/reconcile', {
      operation_class: 'RECONCILIATION_RECOVERY',
      effect_time_revalidation: ['PROFILE'],
    });
    const revoked = { ...facts, profile_valid: false, effect_initiated: true };
    expect(
      revalidateAtEffectTime(
        entry('op.pay.start2', 'POST /pay2', {
          effect_time_revalidation: ['PROFILE'],
        }),
        revoked,
      ).decision,
    ).toBe('DENY_BEFORE_EFFECT');
    expect(revalidateAtEffectTime(reconcile, revoked).decision).toBe(
      'RECONCILE_ONLY',
    );
  });

  it(`${OPERATIONS} FR-010: the five legacy generic sync routes are catalogued as GENERIC_SYNC and denied unless a profile enables them`, () => {
    const ids = Object.values(LEGACY_GENERIC_SYNC_OPERATION_IDS);
    expect(ids).toHaveLength(5);
    const generic = RELEASE_CATALOGUE_ENTRIES.filter(
      (e) => e.operation_class === 'GENERIC_SYNC',
    );
    expect(new Set(generic.map((e) => e.catalogue_operation_id))).toEqual(
      new Set(ids),
    );
    expect(generic.map((e) => e.binding).sort()).toEqual(
      [
        'POST /api/v1/sync/:table',
        'POST /api/v1/sync/record/:table',
        'PATCH /api/v1/sync/record/:table/:id',
        'DELETE /api/v1/sync/record/:table/:id',
        'POST /api/v1/sync/offline-pack',
      ].sort(),
    );
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const e of generic) {
      expect(
        legacyGenericSyncVerdict(e.catalogue_operation_id, new Set()),
      ).toBe('DENY');
      expect(
        decideCatalogueGate({ binding: e.binding, index, admitted: new Set() }),
      ).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
      });
    }
    expect(legacyGenericSyncVerdict(ids[0], new Set([ids[0]]))).toBe(
      'ALLOW_COMPAT',
    );
    expect(legacyGenericSyncVerdict(ids[1], new Set([ids[0]]))).toBe('DENY');
  });
});

describe('feature 39 trusted computing base rows', () => {
  it(`${TCB} FR-011: the content-addressed TCB establishes only from an independent boot policy`, () => {
    expect(contentAddress('x')).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(contentAddress('x')).not.toBe(contentAddress('y'));
    expect(establishTcb(policy, healthy())).toMatchObject({
      established: true,
      product_operations_available: true,
      disable_path_available: true,
    });
    for (const source of ['MANIFEST', 'ENVIRONMENT'] as const) {
      expect(establishTcb({ ...policy, source }, healthy())).toMatchObject({
        established: false,
        policy_refusal: 'CIRCULAR_TRUST',
      });
    }
    for (const component of TCB_COMPONENTS) {
      const state = establishTcb(policy, inject(component, 'CORRUPTED'));
      expect(state.established).toBe(false);
    }
    expect(TCB_COMPONENTS).toHaveLength(8);
  });

  it(`${TCB} FR-012: every boot route kind needs an explicit class and boot rule, never an implicit public exemption`, () => {
    for (const cls of [
      'PUBLIC',
      'PROVIDER_CALLBACK',
      'RECONCILIATION_RECOVERY',
      'RELEASE_CONTROL',
    ] as const) {
      expect(
        validateCatalogueEntry(
          entry('op.boot.x', 'GET /h', { operation_class: cls }),
        ).map((f) => f.defect),
      ).toContain('BOOT_ROUTE_UNCLASSED');
    }
    expect(missingBootRouteKinds(bootEntries)).toEqual([]);
    expect(missingBootRouteKinds(bootEntries.slice(1))).toEqual([
      BOOT_ROUTE_KINDS[0],
    ]);
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const binding of [
      'GET /api/v1/app/version-check',
      'POST /api/v1/contact',
      'POST /api/v1/auth/web-session/login',
      'POST /api/v1/auth/oauth/callback',
    ]) {
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set() }),
      ).toMatchObject({ allow: false, reason: 'NOT_ADMITTED' });
    }
  });

  it(`${TCB} FR-013: a dependency fault fails activation closed while disable and initiated reconciliation stay possible`, () => {
    const tcb = establishTcb(policy, healthy());
    const facts = {
      tcb,
      key_registry_available: true,
      all_keys_known: true,
      valid_signatures: 1,
      quorum: 1,
      presented_generation: 3,
      current_generation: 2,
      state_store_consistent: true,
      audit_receipt_available: true,
    };
    expect(decideActivation(facts)).toEqual({ allow: true, denials: [] });
    expect(
      decideActivation({ ...facts, key_registry_available: false }).denials,
    ).toContain('KEY_REGISTRY_UNAVAILABLE');
    expect(
      decideActivation({ ...facts, all_keys_known: false }).denials,
    ).toContain('UNKNOWN_KEY');
    expect(
      decideActivation({ ...facts, valid_signatures: 1, quorum: 2 }).denials,
    ).toContain('INSUFFICIENT_QUORUM');
    expect(
      decideActivation({ ...facts, presented_generation: 2 }).denials,
    ).toContain('OLDER_GENERATION');
    expect(
      decideActivation({ ...facts, audit_receipt_available: false }).denials,
    ).toContain('AUDIT_RECEIPT_UNAVAILABLE');
    for (const fault of TCB_FAULTS) {
      const faulted = establishTcb(
        policy,
        inject('KEY_REGISTRY_READER', fault),
      );
      const actions = availableControlActions(faulted);
      expect(decideActivation({ ...facts, tcb: faulted }).allow).toBe(false);
      expect(actions).toMatchObject({
        activate: false,
        admit: false,
        rollback: false,
        emergency_disable: true,
        reconcile_initiated: true,
      });
    }
  });
});
