import { createHmac } from 'crypto';
import {
  ManifestContext,
  RELEASE_MANIFEST_REQUIRED_FIELDS,
  RELEASE_MANIFEST_SCHEMA_VERSION,
  ReleaseManifest,
  canonicalManifest,
  validateManifest,
} from '../common/release-manifest-validation.helper';
import { projectReceipt } from './release-control.helper';
import {
  assertSupportedSchema,
  validateJsonSchema,
} from './schemas/json-schema-subset';
import { RELEASE_MANIFEST_SCHEMA_REQUIRED } from './schemas/release-manifest.schema';
import {
  RELEASE_CONTROL_SCHEMAS,
  validateReleaseControlDocument,
} from './schemas/release-control-schemas';

// FR-004: isolated test identities only. HMAC stands in for a signature; no
// production key, signer identity or deployment selector appears here.
const TEST_SECRETS: Record<string, string> = { 'test-k1': 'iso-1' };
const sign = (keyId: string, canonical: string) =>
  createHmac('sha256', TEST_SECRETS[keyId] ?? 'x')
    .update(canonical)
    .digest('hex');
const NOW = new Date('2026-11-10T12:00:00Z');

function signed(m: ReleaseManifest): ReleaseManifest {
  const c = canonicalManifest({ ...m, signatures: [] });
  return {
    ...m,
    signatures: [{ key_id: 'test-k1', signature: sign('test-k1', c) }],
  };
}

function manifest(over: Record<string, unknown> = {}): ReleaseManifest {
  return signed({
    schema_version: RELEASE_MANIFEST_SCHEMA_VERSION,
    manifest_id: 'm-2',
    generation: 2,
    environment: 'test',
    tenant_ids: ['t1'],
    artifact_digest: 'sha256:art',
    catalogue_digest: 'sha256:cat',
    requirements: [
      {
        requirement_id: 'R1',
        operation_ids: ['op.a.read'],
        dependencies: [],
        evidence: [],
      },
    ],
    activate_operation_ids: ['op.a.read'],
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
    ...over,
  } as ReleaseManifest);
}

function ctx(): ManifestContext {
  return {
    now: NOW,
    expected_artifact_digest: 'sha256:art',
    expected_catalogue_digest: 'sha256:cat',
    expected_environment: 'test',
    expected_tenant_id: 't1',
    required_requirement_ids: ['R1'],
    catalogue_ids: new Set(['op.a.read']),
    keys: new Map([
      [
        'test-k1',
        { key_id: 'test-k1', identity_class: 'TEST_ISOLATED', revoked: false },
      ],
    ]),
    revoked_authorities: new Set(),
    quorum: 1,
    current_generation: 1,
    seen_manifest_ids: new Set(),
    audit_receipt_retainable: true,
    production_admission_accepted: false,
    verify: (k, s, c) => sign(k, c) === s,
  };
}

const refusals = (m: ReleaseManifest) => validateManifest(m, ctx()).refusals;

describe('FR-004 release-control machine schemas', () => {
  it('FR-004 the schema requires exactly the validator required fields', () => {
    expect([...RELEASE_MANIFEST_SCHEMA_REQUIRED]).toEqual([
      ...RELEASE_MANIFEST_REQUIRED_FIELDS,
    ]);
  });

  it('FR-004 every schema uses only keywords the validator enforces', () => {
    for (const schema of Object.values(RELEASE_CONTROL_SCHEMAS))
      expect(() => assertSupportedSchema(schema)).not.toThrow();
    expect(() =>
      assertSupportedSchema({ type: 'object', oneOf: [] } as never),
    ).toThrow(/unsupported/);
  });

  it('FR-004 a complete test-signed manifest passes the schema and the validator', () => {
    expect(
      validateReleaseControlDocument('release_manifest', manifest()),
    ).toEqual([]);
    expect(validateManifest(manifest(), ctx())).toEqual({
      ok: true,
      refusals: [],
    });
  });

  it.each([
    ['generation as a string', { generation: '2' }, '/generation:type'],
    ['a negative generation', { generation: -1 }, '/generation:minimum'],
    [
      'an unknown top-level field',
      { selector: 'cohort-a' },
      '/selector:additionalProperties',
    ],
    [
      'a non-date effective_from',
      { effective_from: 'tomorrow' },
      '/effective_from:format',
    ],
    ['tenant_ids as a string', { tenant_ids: 't1' }, '/tenant_ids:type'],
    ['an empty tenant list', { tenant_ids: [] }, '/tenant_ids:minItems'],
    [
      'an operation id with a route',
      { activate_operation_ids: ['POST /sync/:table'] },
      '/activate_operation_ids/0:pattern',
    ],
    [
      'an unknown profile binding',
      { profile: { cohort: 'x' } },
      '/profile/cohort:additionalProperties',
    ],
    [
      'a requirement with an extra field',
      {
        requirements: [
          {
            requirement_id: 'R1',
            operation_ids: [],
            dependencies: [],
            evidence: [],
            waived: true,
          },
        ],
      },
      '/requirements/0/waived:additionalProperties',
    ],
    [
      'authority without expiry',
      { authority: { authority_id: 'auth-1' } },
      '/authority/expires_at:required',
    ],
  ])(
    'FR-004 %s is refused as MACHINE_SCHEMA_VIOLATION before any semantic check',
    (_label, over, subject) => {
      const r = refusals(manifest(over));
      expect(r).toContainEqual({ reason: 'MACHINE_SCHEMA_VIOLATION', subject });
      expect(r.every((x) => x.reason === 'MACHINE_SCHEMA_VIOLATION')).toBe(
        true,
      );
    },
  );

  it('FR-004 a missing field stays SCHEMA_INVALID; a malformed one is the distinct MACHINE_SCHEMA_VIOLATION', () => {
    const missing = { ...manifest() } as unknown as Record<string, unknown>;
    delete missing.signatures;
    expect(
      refusals(missing as unknown as ReleaseManifest).map((x) => x.reason),
    ).toEqual(['SCHEMA_INVALID']);
    // signed() rewrites `signatures`, so the malformed value is applied after signing.
    const malformed = {
      ...manifest(),
      signatures: 'none',
    } as unknown as ReleaseManifest;
    expect(refusals(malformed).map((x) => x.reason)).toEqual([
      'MACHINE_SCHEMA_VIOLATION',
    ]);
  });

  it('FR-004 semantic defects keep their own typed reasons (the schema admits them structurally)', () => {
    expect(
      refusals(manifest({ trusted_root: { key: 'mine' } })).map(
        (x) => x.reason,
      ),
    ).toContain('SELF_CHOSEN_ROOT');
    expect(
      refusals(manifest({ profile: { jurisdiction: '' } })).map(
        (x) => x.reason,
      ),
    ).toContain('PROFILE_BINDING_MISSING');
  });

  it('FR-004 a production identity is never admitted while ADR-007 is not accepted', () => {
    const m = {
      ...manifest(),
      signatures: [{ key_id: 'prod-k', signature: 'any' }],
    };
    const c = {
      ...ctx(),
      keys: new Map([
        [
          'prod-k',
          {
            key_id: 'prod-k',
            identity_class: 'PRODUCTION' as const,
            revoked: false,
          },
        ],
      ]),
    };
    expect(validateManifest(m, c).refusals.map((x) => x.reason)).toContain(
      'PRODUCTION_IDENTITY_NOT_ACCEPTED',
    );
  });

  it('FR-004 the profile manifest record schema accepts the stored projection and refuses a bad digest', () => {
    const record = {
      manifest_id: 'm-2',
      generation: 2,
      artifact_manifest_id: 'sha256:art',
      catalogue_digest: 'sha256:cat',
      signer_set: ['test-k1'],
      tenant_ids: ['t1'],
      operation_ids: ['op.a.read'],
      effective_from: '2026-11-01T00:00:00Z',
      effective_to: '2026-12-01T00:00:00Z',
      supersedes: null,
      manifest_digest: 'a'.repeat(64),
    };
    expect(validateReleaseControlDocument('profile_manifest', record)).toEqual(
      [],
    );
    expect(
      validateReleaseControlDocument('profile_manifest', {
        ...record,
        manifest_digest: 'xyz',
      }),
    ).toContainEqual({
      path: '/manifest_digest',
      keyword: 'pattern',
    });
    expect(
      validateReleaseControlDocument('profile_manifest', {
        ...record,
        signer_set: ['test-k1', 'test-k1'],
      }),
    ).toContainEqual({
      path: '/signer_set',
      keyword: 'uniqueItems',
    });
  });

  it('FR-004 the admission receipt schema matches the redacted receipt projection and refuses leaked fields', () => {
    const receipt = projectReceipt({
      id: '5b0e1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d',
      intent_id: '6c1f2d3e-4f5a-4b6c-9d7e-8f9a0b1c2d3e',
      action: 'ADMIT',
      result: 'REFUSED',
      reasons: ['MACHINE_SCHEMA_VIOLATION'],
      manifest_id: null,
      generation: null,
      request_digest: 'd'.repeat(64),
      created_at: new Date('2026-11-10T12:00:00Z'),
    });
    expect(
      validateReleaseControlDocument('admission_receipt', receipt),
    ).toEqual([]);
    expect(
      validateReleaseControlDocument('admission_receipt', {
        ...receipt,
        request_digest: 'd',
      }),
    ).toContainEqual({
      path: '/request_digest',
      keyword: 'additionalProperties',
    });
    expect(
      validateReleaseControlDocument('admission_receipt', {
        ...receipt,
        result: 'MAYBE',
      }),
    ).toContainEqual({
      path: '/result',
      keyword: 'enum',
    });
  });

  it('FR-004 the subset validator resolves $ref and reports JSON pointers', () => {
    const schema = {
      type: 'object',
      properties: { a: { $ref: '#/$defs/n' } },
      $defs: { n: { type: 'integer' } },
    } as const;
    expect(validateJsonSchema(schema, { a: 1 })).toEqual([]);
    expect(validateJsonSchema(schema, { a: 'x' })).toEqual([
      { path: '/a', keyword: 'type' },
    ]);
  });
});
