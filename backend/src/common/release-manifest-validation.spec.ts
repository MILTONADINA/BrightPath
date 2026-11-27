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

describe('FR-004 machine schema and isolated test identities', () => {
  it('FR-004 a complete test-signed manifest validates', () => {
    expect(validateManifest(baseManifest(), ctx())).toEqual({
      ok: true,
      refusals: [],
    });
  });

  it('FR-004 a missing schema field is refused as SCHEMA_INVALID', () => {
    expect(Array.from(RELEASE_MANIFEST_REQUIRED_FIELDS).length).toBeGreaterThan(
      0,
    );
    for (const field of RELEASE_MANIFEST_REQUIRED_FIELDS) {
      const m = { ...baseManifest() } as unknown as Record<string, unknown>;
      delete m[field];
      expect(reasons(m as unknown as ReleaseManifest)).toContain(
        'SCHEMA_INVALID',
      );
    }
  });

  it('FR-004 a production identity is refused while the ADR is not accepted', () => {
    const m = {
      ...baseManifest(),
      signatures: [{ key_id: 'prod-k', signature: 'any' }],
    };
    expect(reasons(m)).toEqual(
      expect.arrayContaining([
        'PRODUCTION_IDENTITY_NOT_ACCEPTED',
        'INSUFFICIENT_QUORUM',
      ]),
    );
  });
});

describe('FR-005 every manifest defect has its own typed reason', () => {
  const cases: [ManifestRefusal, () => [ReleaseManifest, ManifestContext]][] = [
    [
      'MISSING_REQUIREMENT',
      () => [
        baseManifest(),
        ctx({ required_requirement_ids: ['R1', 'R2', 'R3'] }),
      ],
    ],
    [
      'DUPLICATE_REQUIREMENT',
      () => {
        const b = baseManifest();
        return [
          signed({
            ...b,
            requirements: [...b.requirements, b.requirements[0]],
          }),
          ctx(),
        ];
      },
    ],
    [
      'UNKNOWN_DEPENDENCY',
      () => {
        const b = baseManifest();
        return [
          signed({
            ...b,
            requirements: [
              b.requirements[0],
              { ...b.requirements[1], dependencies: ['R9'] },
            ],
          }),
          ctx(),
        ];
      },
    ],
    [
      'STALE_EVIDENCE',
      () => {
        const b = baseManifest();
        return [
          signed({
            ...b,
            requirements: [
              {
                ...b.requirements[0],
                evidence: [
                  {
                    ref: 'e1',
                    observed_at: '2026-10-01T00:00:00Z',
                    expires_at: '2026-11-05T00:00:00Z',
                  },
                ],
              },
              b.requirements[1],
            ],
          }),
          ctx(),
        ];
      },
    ],
    [
      'STALE_CONFIGURATION',
      () => [baseManifest(), ctx({ expected_config_digest: 'sha256:new' })],
    ],
    [
      'WRONG_ARTIFACT',
      () => [baseManifest(), ctx({ expected_artifact_digest: 'sha256:other' })],
    ],
    [
      'WRONG_ENVIRONMENT',
      () => [baseManifest(), ctx({ expected_environment: 'staging' })],
    ],
    ['WRONG_TENANT', () => [baseManifest(), ctx({ expected_tenant_id: 't2' })]],
    [
      'EXPIRED_AUTHORITY',
      () => {
        const b = baseManifest();
        return [
          signed({
            ...b,
            authority: {
              authority_id: 'auth-1',
              expires_at: '2026-11-01T00:00:00Z',
            },
          }),
          ctx(),
        ];
      },
    ],
    [
      'REVOKED_AUTHORITY',
      () => [baseManifest(), ctx({ revoked_authorities: new Set(['auth-1']) })],
    ],
    [
      'BAD_SIGNATURE',
      () => [
        {
          ...baseManifest(),
          signatures: [{ key_id: 'test-k1', signature: 'forged' }],
        },
        ctx(),
      ],
    ],
    [
      'UNKNOWN_KEY',
      () => [
        {
          ...baseManifest(),
          signatures: [{ key_id: 'ghost', signature: 'x' }],
        },
        ctx(),
      ],
    ],
    ['INSUFFICIENT_QUORUM', () => [baseManifest(), ctx({ quorum: 2 })]],
    ['DOWNGRADE', () => [baseManifest(), ctx({ current_generation: 2 })]],
    [
      'REPLAY',
      () => [baseManifest(), ctx({ seen_manifest_ids: new Set(['m-2']) })],
    ],
    [
      'PARTIAL_ACTIVATION',
      () => {
        const b = baseManifest();
        return [signed({ ...b, activate_operation_ids: ['op.a.read'] }), ctx()];
      },
    ],
    [
      'AUDIT_RECEIPT_UNRETAINABLE',
      () => [baseManifest(), ctx({ audit_receipt_retainable: false })],
    ],
    [
      'UNKNOWN_OPERATION',
      () => [baseManifest(), ctx({ catalogue_ids: new Set(['op.a.read']) })],
    ],
  ];

  it.each(cases)('FR-005 refuses %s', (reason, build) => {
    const [m, c] = build();
    const verdict = validateManifest(m, c);
    expect(verdict.ok).toBe(false);
    expect(verdict.refusals.map((r) => r.reason)).toContain(reason);
  });

  it('FR-005 every defect reason in the fixture set is distinct', () => {
    expect(new Set(cases.map(([r]) => r)).size).toBe(cases.length);
  });

  it('FR-005 a tampered body breaks the signature', () => {
    const m = { ...baseManifest(), generation: 9 };
    expect(reasons(m)).toContain('BAD_SIGNATURE');
  });

  it('FR-005 a lost response reconciles to the committed state without reapplying', () => {
    const committed = new Map([
      ['intent-1', { request_digest: 'd1', generation: 2, manifest_id: 'm-2' }],
    ]);
    const state = {
      generation: 2,
      manifest_id: 'm-2',
      committed_intents: committed,
    };
    const retry = {
      intent_id: 'intent-1',
      request_digest: 'd1',
      manifest_id: 'm-2',
      target_generation: 2,
      expected_prior_generation: 1,
    };
    expect(reconcileActivation(state, retry)).toEqual({
      outcome: 'ALREADY_COMMITTED',
      generation: 2,
      manifest_id: 'm-2',
    });
    expect(
      reconcileActivation(state, { ...retry, request_digest: 'd2' }),
    ).toEqual({ outcome: 'INTENT_CONFLICT' });
  });

  it('FR-005 a response lost before commit reconciles to the prior state then applies once', () => {
    const state = {
      generation: 1,
      manifest_id: 'm-1',
      committed_intents: new Map(),
    };
    const req = {
      intent_id: 'intent-2',
      request_digest: 'd',
      manifest_id: 'm-2',
      target_generation: 2,
      expected_prior_generation: 1,
    };
    expect(reconcileActivation(state, req)).toEqual({ outcome: 'APPLY' });
    expect(
      reconcileActivation({ ...state, generation: 3, manifest_id: 'm-3' }, req),
    ).toEqual({ outcome: 'STALE_PRIOR', generation: 3, manifest_id: 'm-3' });
  });
});

describe('FR-006 profile bindings and self-chosen trust', () => {
  it.each([
    'jurisdiction',
    'institution',
    'locale',
    'device',
    'identity',
    'provider',
    'journey_owner',
    'data_owner',
  ] as const)('FR-006 a profile missing %s cannot activate', (binding) => {
    const b = baseManifest();
    const m = signed({ ...b, profile: { ...b.profile, [binding]: '' } });
    expect(missingProfileBindings(m)).toEqual([binding]);
    expect(validateManifest(m, ctx()).refusals).toContainEqual({
      reason: 'PROFILE_BINDING_MISSING',
      subject: binding,
    });
  });

  it('FR-006 a manifest cannot choose its own trusted root or bootstrap exceptions', () => {
    const b = baseManifest();
    expect(reasons(signed({ ...b, trusted_root: 'mine' }))).toContain(
      'SELF_CHOSEN_ROOT',
    );
    expect(
      reasons(signed({ ...b, bootstrap_exceptions: ['/sync'] })),
    ).toContain('SELF_CHOSEN_BOOTSTRAP_EXCEPTION');
  });
});

describe('US-39.2 a release manifest is validated, bound and recoverable', () => {
  it('US-39.2 a deleted catalogue mapping rejects admission', () => {
    expect(
      reasons(baseManifest(), ctx({ catalogue_ids: new Set(['op.b.write']) })),
    ).toContain('UNKNOWN_OPERATION');
  });

  it('US-39.2 a missing, expired or invalidly signed profile exposes nothing', () => {
    const b = baseManifest();
    expect(validateManifest({ ...b, signatures: [] }, ctx()).ok).toBe(false);
    expect(
      validateManifest(b, ctx({ now: new Date('2026-12-02T00:00:00Z') })).ok,
    ).toBe(false);
    expect(
      validateManifest(
        { ...b, signatures: [{ key_id: 'test-k2', signature: 'bad' }] },
        ctx(),
      ).ok,
    ).toBe(false);
  });

  it('US-39.2 a two-signer quorum passes only with two valid test signatures', () => {
    const two = signed(baseManifest(), ['test-k1', 'test-k2']);
    expect(validateManifest(two, ctx({ quorum: 2 })).ok).toBe(true);
  });
});

describe('BPA-TYPED-OFFLINE D3', () => {
  it('BP-RELEASE-AC-003: manifest validation rejects every listed defect and reconciles a lost response', () => {
    const b = baseManifest();
    const fixtures: [ManifestRefusal, ReleaseManifest, ManifestContext][] = [
      [
        'MISSING_REQUIREMENT',
        b,
        ctx({ required_requirement_ids: ['R1', 'R2', 'R9'] }),
      ],
      [
        'DUPLICATE_REQUIREMENT',
        signed({ ...b, requirements: [...b.requirements, b.requirements[1]] }),
        ctx(),
      ],
      ['WRONG_ENVIRONMENT', b, ctx({ expected_environment: 'prod' })],
      [
        'REVOKED_AUTHORITY',
        b,
        ctx({ revoked_authorities: new Set(['auth-1']) }),
      ],
      ['REPLAY', b, ctx({ seen_manifest_ids: new Set(['m-2']) })],
      ['DOWNGRADE', b, ctx({ current_generation: 5 })],
      [
        'AUDIT_RECEIPT_UNRETAINABLE',
        b,
        ctx({ audit_receipt_retainable: false }),
      ],
    ];
    for (const [reason, m, c] of fixtures)
      expect(validateManifest(m, c).refusals.map((r) => r.reason)).toContain(
        reason,
      );
    const committed = new Map([
      ['i', { request_digest: 'd', generation: 2, manifest_id: 'm-2' }],
    ]);
    const retry = reconcileActivation(
      { generation: 2, manifest_id: 'm-2', committed_intents: committed },
      {
        intent_id: 'i',
        request_digest: 'd',
        manifest_id: 'm-2',
        target_generation: 2,
        expected_prior_generation: 1,
      },
    );
    expect(retry).toEqual({
      outcome: 'ALREADY_COMMITTED',
      generation: 2,
      manifest_id: 'm-2',
    });
  });

  it('BP-BLUEPRINT-0020-R02-AC-001: deleted catalogue mapping rejects admission; manifest cannot choose its root', () => {
    const b = baseManifest();
    expect(
      reasons(b, ctx({ catalogue_ids: new Set(['op.a.read']) })),
    ).toContain('UNKNOWN_OPERATION');
    expect(reasons(signed({ ...b, trusted_root: { key: 'mine' } }))).toContain(
      'SELF_CHOSEN_ROOT',
    );
    expect(
      reasons(signed({ ...b, bootstrap_exceptions: ['public'] })),
    ).toContain('SELF_CHOSEN_BOOTSTRAP_EXCEPTION');
  });

  it('BP-BLUEPRINT-0334-R01-AC-001: profile missing owner bindings cannot activate', () => {
    const b = baseManifest();
    const m = signed({ ...b, profile: { jurisdiction: 'XX' } });
    const v = validateManifest(m, ctx());
    expect(v.ok).toBe(false);
    expect(
      v.refusals.filter((r) => r.reason === 'PROFILE_BINDING_MISSING'),
    ).toHaveLength(7);
    expect(validateManifest({ ...b, signatures: [] }, ctx()).ok).toBe(false);
    expect(
      validateManifest(b, ctx({ expected_artifact_digest: 'sha256:x' })).ok,
    ).toBe(false);
  });
});
