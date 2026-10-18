import {
  FIXTURE_DEPLOYMENT,
  FIXTURE_NOW,
  PROBE_OPERATION,
  PUBLIC_OPERATION,
  SECOND_TENANT_OPERATION,
  TENANT_OPERATION,
  encodeCanonical,
  fixtureClassifications,
  fixtureContracts,
  fixtureKey,
  manifestDocument,
  signManifest,
  verifiedPolicy,
} from '../../test/support/release-authority-fixture';
import { sign } from 'node:crypto';
import { operationCatalogue } from './operation-catalogue';
import {
  type AdmissionContext,
  type AdmissionResult,
  type ChainExpectation,
  MANIFEST_SIGNATURE_DOMAIN,
  admitProfileManifest,
  manifestSigningStatement,
} from './profile-manifest';
import { sha256Digest } from './release-trust';
import {
  ENABLEABLE_AUTHENTICATION,
  operationSetFindings,
} from './profile-manifest-operations';

/**
 * INV-AUTHZ-032 / INV-CONTRACT-030 / RELEASE-AUTH-AC-001, AC-003, AC-005:
 * signed manifest admission refuses every malformed or unauthorized input.
 */
describe('profile manifest admission (INV-AUTHZ-032, INV-CONTRACT-030)', () => {
  const catalogue = operationCatalogue();
  const approver = fixtureKey('approver-one');
  const policy = verifiedPolicy([approver]);
  const operations = [PUBLIC_OPERATION, TENANT_OPERATION].sort();
  const context = (
    patch: Partial<AdmissionContext> = {},
  ): AdmissionContext => ({
    policy,
    catalogue,
    classifications: fixtureClassifications([
      ...operations,
      SECOND_TENANT_OPERATION,
    ]),
    contracts: fixtureContracts([...operations, SECOND_TENANT_OPERATION]),
    deployment: FIXTURE_DEPLOYMENT,
    now: FIXTURE_NOW,
    chain: { kind: 'FIRST' },
    ...patch,
  });
  const admit = (
    document: Record<string, unknown> = manifestDocument(),
    patch: Partial<AdmissionContext> = {},
  ): AdmissionResult =>
    admitProfileManifest(signManifest(document, [approver]), context(patch));
  const codes = (result: AdmissionResult) =>
    'findings' in result ? result.findings.map((finding) => finding.code) : [];

  it('admits a canonical, correctly bound, quorum-signed manifest', () => {
    const result = admit();
    expect('admitted' in result).toBe(true);
    if (!('admitted' in result)) return;
    expect(result.admitted.digest).toBe(
      encodeCanonical(manifestDocument()).digest,
    );
    expect([...result.admitted.enabledOperations]).toEqual(operations);
    expect(result.admitted.selector).toEqual({ kind: 'COHORT_FREE' });
    expect(result.admitted.sequence).toBe(1);
  });

  it('admits a cohort-scoped successor that extends the recorded chain', () => {
    const predecessor = encodeCanonical(manifestDocument()).digest;
    const chain: ChainExpectation = {
      kind: 'SUCCESSOR',
      digest: predecessor,
      sequence: 1,
    };
    const result = admit(
      manifestDocument({
        sequence: 2,
        predecessor_digest: predecessor,
        selector: { kind: 'COHORT', cohort_id: 'first-school', revision: 3 },
      }),
      { chain },
    );
    expect('admitted' in result && result.admitted.selector).toEqual({
      kind: 'COHORT',
      cohortId: 'first-school',
      revision: 3,
    });
  });

  it('re-reads a recorded row by shape without its chain', () => {
    const result = admit(
      manifestDocument({
        sequence: 5,
        predecessor_digest: `sha256:${'b'.repeat(64)}`,
      }),
      { chain: { kind: 'RECORDED' } },
    );
    expect('admitted' in result).toBe(true);
    expect(
      codes(
        admit(manifestDocument({ predecessor_digest: 'not-a-digest' }), {
          chain: { kind: 'RECORDED' },
        }),
      ),
    ).toContain('PREDECESSOR_MISMATCH');
  });

  it('signs a fixed-size statement of the manifest digest, never the bytes themselves', () => {
    const small = encodeCanonical(manifestDocument()).bytes;
    const large = encodeCanonical(
      manifestDocument({ manifest_id: `large-${'x'.repeat(50)}` }),
    ).bytes;
    expect(large.length).toBeGreaterThan(small.length);
    // The exact signing input an offline tool must reproduce (LB-10 D10-2).
    expect(manifestSigningStatement(small).toString('utf8')).toBe(
      `brightpath.release.profile-manifest-digest.v1\n${sha256Digest(small)}`,
    );
    expect(manifestSigningStatement(small)).toHaveLength(117);
    expect(manifestSigningStatement(large)).toHaveLength(117);
    const signedOver = (message: Buffer) => ({
      manifest: small.toString('base64'),
      signatures: [
        {
          key_id: approver.keyId,
          role: 'release-approver',
          signature: sign(null, message, approver.privateKey).toString(
            'base64',
          ),
        },
      ],
    });
    expect(
      'admitted' in
        admitProfileManifest(
          signedOver(manifestSigningStatement(small)),
          context(),
        ),
    ).toBe(true);
    for (const message of [
      small,
      Buffer.concat([Buffer.from(MANIFEST_SIGNATURE_DOMAIN), small]),
      Buffer.concat([
        Buffer.from('brightpath.release.profile-manifest.v1\n'),
        small,
      ]),
    ]) {
      expect(
        codes(admitProfileManifest(signedOver(message), context())),
      ).toEqual(['SIGNATURE_INVALID', 'QUORUM_NOT_MET']);
    }
  });

  it('verifies signatures before trusting any field', () => {
    const forged = signManifest(manifestDocument(), [fixtureKey('stranger')]);
    expect(codes(admitProfileManifest(forged, context()))).toEqual([
      'UNKNOWN_KEY',
      'QUORUM_NOT_MET',
    ]);
    const unsigned = {
      ...signManifest(manifestDocument(), [approver]),
      signatures: [],
    };
    expect(codes(admitProfileManifest(unsigned, context()))).toContain(
      'QUORUM_NOT_MET',
    );
  });

  it('refuses a self-declared key carried inside the manifest', () => {
    expect(
      codes(admit(manifestDocument({ trusted_keys: [{ key_id: 'mine' }] }))),
    ).toEqual(['SCHEMA_INVALID']);
  });

  it.each([
    ['a non-object envelope', 'manifest'],
    [
      'an envelope with extra fields',
      { manifest: 'e30=', signatures: [], extra: 1 },
    ],
    ['non-canonical base64', { manifest: 'e30', signatures: [] }],
  ])('refuses %s', (_label, envelope) => {
    expect(codes(admitProfileManifest(envelope, context()))).toEqual([
      'ENVELOPE_MALFORMED',
    ]);
  });

  it('refuses an oversized manifest', () => {
    const bytes = Buffer.alloc(1_048_577, 0x20);
    expect(
      codes(
        admitProfileManifest(
          signManifest(null, [approver], { bytes }),
          context(),
        ),
      ),
    ).toEqual(['MANIFEST_TOO_LARGE']);
  });

  it('refuses signed but non-canonical bytes, including duplicate keys', () => {
    const pretty = Buffer.from(JSON.stringify(manifestDocument(), null, 2));
    expect(
      codes(
        admitProfileManifest(
          signManifest(null, [approver], { bytes: pretty }),
          context(),
        ),
      ),
    ).toEqual(['MANIFEST_NOT_CANONICAL']);
    const canonical =
      encodeCanonical(manifestDocument()).bytes.toString('utf8');
    const duplicated = Buffer.from(
      canonical.replace('{', '{"deployment":{},'),
      'utf8',
    );
    expect(
      codes(
        admitProfileManifest(
          signManifest(null, [approver], { bytes: duplicated }),
          context(),
        ),
      ),
    ).toEqual(['MANIFEST_NOT_CANONICAL']);
  });

  it.each([
    [
      'a missing field',
      (d: Record<string, unknown>) => delete d.selector,
      'SCHEMA_INVALID',
    ],
    [
      'a malformed manifest id',
      (d: Record<string, unknown>) => (d.manifest_id = 'X'),
      'SCHEMA_INVALID',
    ],
    [
      'an extra deployment field',
      (d: Record<string, unknown>) =>
        ((d.deployment as Record<string, unknown>).region = 'iad1'),
      'SCHEMA_INVALID',
    ],
    [
      'an unaccepted schema',
      (d: Record<string, unknown>) =>
        (d.schema = 'brightpath.release.profile-manifest/v2'),
      'SCHEMA_NOT_ACCEPTED',
    ],
    [
      'a preview environment',
      (d: Record<string, unknown>) =>
        ((d.deployment as Record<string, unknown>).vercel_env = 'preview'),
      'WRONG_ENVIRONMENT',
    ],
    [
      'another project',
      (d: Record<string, unknown>) =>
        ((d.deployment as Record<string, unknown>).project_id = 'prj_other'),
      'WRONG_ENVIRONMENT',
    ],
    [
      'another commit',
      (d: Record<string, unknown>) =>
        ((d.deployment as Record<string, unknown>).commit_sha = 'b'.repeat(40)),
      'WRONG_COMMIT',
    ],
    [
      'another catalogue',
      (d: Record<string, unknown>) =>
        ((d.deployment as Record<string, unknown>).catalogue_digest =
          `sha256:${'c'.repeat(64)}`),
      'WRONG_CATALOGUE',
    ],
    [
      'an inverted window',
      (d: Record<string, unknown>) =>
        (d.expires_at = '2026-10-01T00:00:00.000Z'),
      'INVALID_WINDOW',
    ],
    [
      'a non-ISO window',
      (d: Record<string, unknown>) => (d.effective_from = '2026-11-01'),
      'INVALID_WINDOW',
    ],
    [
      'an expired window',
      (d: Record<string, unknown>) =>
        (d.expires_at = '2026-11-15T00:00:00.000Z'),
      'EXPIRED',
    ],
    [
      'a first manifest that is not sequence 1',
      (d: Record<string, unknown>) => (d.sequence = 2),
      'SEQUENCE_NOT_MONOTONIC',
    ],
    [
      'a fractional sequence',
      (d: Record<string, unknown>) => (d.sequence = '1'),
      'SEQUENCE_NOT_MONOTONIC',
    ],
    [
      'a first manifest with a predecessor',
      (d: Record<string, unknown>) =>
        (d.predecessor_digest = `sha256:${'d'.repeat(64)}`),
      'PREDECESSOR_MISMATCH',
    ],
    [
      'an unknown selector',
      (d: Record<string, unknown>) => (d.selector = { kind: 'EVERYONE' }),
      'SELECTOR_INVALID',
    ],
    [
      'a cohort without a revision',
      (d: Record<string, unknown>) =>
        (d.selector = { kind: 'COHORT', cohort_id: 'first-school' }),
      'SELECTOR_INVALID',
    ],
    [
      'a cohort at revision zero',
      (d: Record<string, unknown>) =>
        (d.selector = {
          kind: 'COHORT',
          cohort_id: 'first-school',
          revision: 0,
        }),
      'SELECTOR_INVALID',
    ],
    [
      'a non-object selector',
      (d: Record<string, unknown>) => (d.selector = 'COHORT_FREE'),
      'SELECTOR_INVALID',
    ],
  ])('refuses %s', (_label, mutate, finding) => {
    const document = manifestDocument();
    mutate(document);
    expect(codes(admit(document))).toContain(finding);
  });

  it('refuses a successor that does not advance or name its predecessor', () => {
    const chain: ChainExpectation = {
      kind: 'SUCCESSOR',
      digest: `sha256:${'e'.repeat(64)}`,
      sequence: 4,
    };
    const result = admit(
      manifestDocument({
        sequence: 4,
        predecessor_digest: `sha256:${'f'.repeat(64)}`,
      }),
      { chain },
    );
    expect(codes(result)).toEqual(
      expect.arrayContaining([
        'SEQUENCE_NOT_MONOTONIC',
        'PREDECESSOR_MISMATCH',
      ]),
    );
  });

  const enabling = (enabled: string[], patch: Partial<AdmissionContext> = {}) =>
    codes(admit(manifestDocument({ enabled_operations: enabled }), patch));

  it.each([
    ['an empty operation set', [], 'EMPTY_OPERATION_SET'],
    [
      'unsorted operations',
      [TENANT_OPERATION, PUBLIC_OPERATION],
      'OPERATIONS_NOT_SORTED_UNIQUE',
    ],
    [
      'a repeated operation',
      [PUBLIC_OPERATION, PUBLIC_OPERATION],
      'OPERATIONS_NOT_SORTED_UNIQUE',
    ],
    [
      'an uncatalogued operation',
      ['http.Ghost.handler'],
      'OPERATION_NOT_LISTED',
    ],
    ['a release probe', [PROBE_OPERATION], 'CONTROL_PLANE_OPERATION'],
    ['an Edge entrypoint', ['edge.health'], 'OPERATION_KIND_NOT_ENABLEABLE'],
    [
      'a queue job',
      ['queue.email.send-email'],
      'OPERATION_KIND_NOT_ENABLEABLE',
    ],
    [
      'a startup effect',
      ['startup.SearchService.initializeIndexes'],
      'OPERATION_KIND_NOT_ENABLEABLE',
    ],
    [
      'an unresolved handler',
      ['http.AppController.getHello'],
      'OPERATION_AUTH_NOT_ENABLEABLE',
    ],
    [
      'a service-role settlement callback',
      ['http.MobileMoneySettlementController.settle'],
      'OPERATION_AUTH_NOT_ENABLEABLE',
    ],
    [
      'the provider auth-hook callback',
      ['http.AuthHookController.recordLoginAttempt'],
      'OPERATION_AUTH_NOT_ENABLEABLE',
    ],
    [
      'an unclassified operation',
      ['http.UsersController.getMyProfile'],
      'OPERATION_UNCLASSIFIED',
    ],
  ])('refuses %s', (_label, enabled, finding) => {
    expect(enabling(enabled as string[])).toContain(finding);
  });

  it('refuses an otherwise admissible provider callback (the auth hook)', () => {
    const hook = 'http.AuthHookController.recordLoginAttempt';
    expect(
      enabling([hook], {
        classifications: fixtureClassifications([hook]),
        contracts: fixtureContracts([hook]),
      }),
    ).toEqual(['OPERATION_AUTH_NOT_ENABLEABLE']);
  });

  it('enables only the closed allowlist of (kind, authentication) pairs', () => {
    // Every pair the real catalogue contains. A new pair (for example a new
    // provider-callback class) fails here until someone names it, and
    // admission refuses it meanwhile because the allowlist is closed.
    const representative = new Map<string, string>();
    for (const entry of catalogue.entries.values()) {
      const pair = `${entry.kind}/${entry.auth}`;
      if (!representative.has(pair)) representative.set(pair, entry.id);
    }
    expect([...representative.keys()].sort()).toEqual([
      'EDGE_FUNCTION/EDGE_CONTAINED',
      'HTTP_ROUTE/AUTH_HOOK_SECRET',
      'HTTP_ROUTE/CRON_SECRET',
      'HTTP_ROUTE/PUBLIC',
      'HTTP_ROUTE/RELEASE_PROBE',
      'HTTP_ROUTE/SERVICE_ROLE_BEARER',
      'HTTP_ROUTE/UNRESOLVED',
      'HTTP_ROUTE/USER_SESSION',
      'QUEUE_JOB/WORKER',
      'SCHEDULE/SCHEDULER',
      'STARTUP_EFFECT/STARTUP',
    ]);
    const refusals = new Set([
      'CONTROL_PLANE_OPERATION',
      'OPERATION_KIND_NOT_ENABLEABLE',
      'OPERATION_AUTH_NOT_ENABLEABLE',
    ]);
    const enableable = [...representative]
      .filter(([, id]) =>
        operationSetFindings([id], {
          catalogue,
          classifications: fixtureClassifications([id]),
          contracts: fixtureContracts([id]),
          controlPlaneOperations: policy.controlPlaneOperations,
        }).every((finding) => !refusals.has(finding.code)),
      )
      .map(([pair]) => pair)
      .sort();
    expect(enableable).toEqual([
      'HTTP_ROUTE/CRON_SECRET',
      'HTTP_ROUTE/PUBLIC',
      'HTTP_ROUTE/USER_SESSION',
      'SCHEDULE/SCHEDULER',
    ]);
    expect(
      Object.entries(ENABLEABLE_AUTHENTICATION)
        .flatMap(([kind, classes]) =>
          [...(classes ?? [])].map((auth) => `${kind}/${auth}`),
        )
        .sort(),
    ).toEqual(enableable);
  });

  it('refuses unreviewed or invalid classifications and contracts (D6, OWNER-API-001)', () => {
    expect(
      enabling(operations, {
        classifications: fixtureClassifications(operations, 'TENANT', null),
      }),
    ).toContain('CLASSIFICATION_UNREVIEWED');
    expect(
      enabling(operations, { contracts: fixtureContracts(operations, null) }),
    ).toContain('CONTRACT_UNREVIEWED');
    expect(enabling(operations, { contracts: {} })).toContain(
      'OPERATION_CONTRACT_UNDECLARED',
    );
    const badClass = fixtureClassifications(operations);
    badClass[PUBLIC_OPERATION] = {
      ...badClass[PUBLIC_OPERATION],
      requirements: [],
    };
    expect(enabling(operations, { classifications: badClass })).toContain(
      'CLASSIFICATION_INVALID',
    );
    const badContract = fixtureContracts(operations);
    badContract[PUBLIC_OPERATION] = {
      ...badContract[PUBLIC_OPERATION],
      intentId: 'REQUIRED',
    };
    expect(enabling(operations, { contracts: badContract })).toContain(
      'CONTRACT_INVALID',
    );
  });

  it('requires the dependency closure, every child and the parent schedule', () => {
    const withDependency = fixtureClassifications([
      ...operations,
      SECOND_TENANT_OPERATION,
    ]);
    withDependency[TENANT_OPERATION] = {
      ...withDependency[TENANT_OPERATION],
      dependencies: [SECOND_TENANT_OPERATION],
    };
    expect(enabling(operations, { classifications: withDependency })).toContain(
      'DEPENDENCY_NOT_ENABLED',
    );
    expect(
      enabling([...operations, SECOND_TENANT_OPERATION].sort(), {
        classifications: withDependency,
      }),
    ).toEqual([]);

    const cron = 'cron.internal.cron.event-feed-retention';
    const route = 'http.EventsCronController.run';
    const scheduled = {
      classifications: fixtureClassifications([cron, route]),
      contracts: fixtureContracts([cron, route]),
    };
    expect(enabling([route], scheduled)).toContain('SCHEDULE_NOT_ENABLED');
    expect(enabling([cron], scheduled)).toContain('DEPENDENCY_NOT_ENABLED');
    expect(enabling([cron, route].sort(), scheduled)).toEqual([]);
  });
});
