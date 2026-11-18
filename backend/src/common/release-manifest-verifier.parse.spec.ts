import {
  parseManifest,
  sha256Hex,
  REQUIRED_PROFILE_BINDINGS,
} from './release-manifest-verifier';

const D = (c: string) => c.repeat(64);

function valid(): Record<string, unknown> {
  return {
    schema_version: 1,
    manifest_id: 'first-school-2026-11',
    sequence: 2,
    predecessor_digest: D('a'),
    not_before: '2026-11-01T00:00:00Z',
    not_after: '2026-12-01T00:00:00Z',
    target_environment: 'production',
    cohort_key: 'cohort-1',
    profile: {
      profile_key: 'FIRST_SCHOOL_PORTAL_V1',
      version: 1,
      bindings: Object.fromEntries(
        REQUIRED_PROFILE_BINDINGS.map((b) => [b, `${b}-v1`]),
      ),
    },
    artifact_set_digest: D('1'),
    operation_catalogue_digest: D('2'),
    dependency_graph_digest: D('3'),
    configuration_digest: D('4'),
    evidence_digest: D('5'),
    issuer: 'release-approvers',
    provenance: { commit_sha: 'f'.repeat(40), ci_run_ref: 'run-1' },
    controls: { suspendable: true, revocable: true, rollback_to_digest: null },
    enabled_operations: ['fees.invoice.read', 'students.list'],
  };
}

function mutate(fn: (m: Record<string, any>) => void): string {
  const m = valid() as Record<string, any>;
  fn(m);
  return JSON.stringify(m);
}

describe('parseManifest', () => {
  it('accepts a fully bound manifest and returns it unchanged', () => {
    expect(parseManifest(JSON.stringify(valid()))).toEqual(valid());
  });
  it('accepts a first manifest with no predecessor and a rollback target', () => {
    const ok = parseManifest(
      mutate((m) => {
        m.predecessor_digest = null;
        m.controls.rollback_to_digest = D('9');
      }),
    );
    expect(ok?.predecessor_digest).toBeNull();
    expect(ok?.controls.rollback_to_digest).toBe(D('9'));
  });

  it.each([
    ['not JSON', '{nope'],
    ['JSON null', 'null'],
    ['a JSON array', '[]'],
    ['a JSON string', '"x"'],
  ])('rejects %s', (_n, bytes) => {
    expect(parseManifest(bytes)).toBeNull();
  });

  it.each<[string, (m: Record<string, any>) => void]>([
    ['wrong schema version', (m) => (m.schema_version = 2)],
    ['missing manifest id', (m) => delete m.manifest_id],
    ['empty manifest id', (m) => (m.manifest_id = '')],
    ['oversize manifest id', (m) => (m.manifest_id = 'x'.repeat(129))],
    ['non-integer sequence', (m) => (m.sequence = 1.5)],
    ['zero sequence', (m) => (m.sequence = 0)],
    ['string sequence', (m) => (m.sequence = '2')],
    ['malformed predecessor digest', (m) => (m.predecessor_digest = 'abc')],
    [
      'uppercase predecessor digest',
      (m) => (m.predecessor_digest = 'A'.repeat(64)),
    ],
    ['undefined predecessor', (m) => delete m.predecessor_digest],
    ['unparseable not_before', (m) => (m.not_before = 'yesterday')],
    ['missing not_after', (m) => delete m.not_after],
    ['window ending at its start', (m) => (m.not_after = m.not_before)],
    [
      'window ending before its start',
      (m) => (m.not_after = '2026-10-01T00:00:00Z'),
    ],
    ['missing environment', (m) => delete m.target_environment],
    ['missing cohort key', (m) => (m.cohort_key = '')],
    ['short artifact digest', (m) => (m.artifact_set_digest = 'abc')],
    ['missing evidence digest', (m) => delete m.evidence_digest],
    ['missing issuer', (m) => delete m.issuer],
    ['missing profile', (m) => delete m.profile],
    ['empty profile key', (m) => (m.profile.profile_key = '')],
    ['zero profile version', (m) => (m.profile.version = 0)],
    ['fractional profile version', (m) => (m.profile.version = 1.2)],
    ['missing bindings', (m) => delete m.profile.bindings],
    ...REQUIRED_PROFILE_BINDINGS.map(
      (b): [string, (m: Record<string, any>) => void] => [
        `missing ${b} binding`,
        (m) => delete m.profile.bindings[b],
      ],
    ),
    ['missing provenance', (m) => delete m.provenance],
    ['short commit sha', (m) => (m.provenance.commit_sha = 'abc123')],
    ['missing ci run ref', (m) => (m.provenance.ci_run_ref = '')],
    ['missing controls', (m) => delete m.controls],
    ['not suspendable', (m) => (m.controls.suspendable = false)],
    ['not revocable', (m) => (m.controls.revocable = 'yes')],
    ['bad rollback digest', (m) => (m.controls.rollback_to_digest = 'zzz')],
    ['undefined rollback digest', (m) => delete m.controls.rollback_to_digest],
    ['enabled_operations not an array', (m) => (m.enabled_operations = 'a')],
    ['blank enabled operation', (m) => (m.enabled_operations = [''])],
    ['non-string enabled operation', (m) => (m.enabled_operations = [1])],
    [
      'oversize enabled operation',
      (m) => (m.enabled_operations = ['x'.repeat(129)]),
    ],
    [
      'duplicate enabled operation',
      (m) => (m.enabled_operations = ['a.b', 'a.b']),
    ],
  ])('rejects %s', (_n, fn) => {
    expect(parseManifest(mutate(fn))).toBeNull();
  });

  it('accepts an empty enabled operation list (nothing is enabled, nothing defaulted)', () => {
    expect(
      parseManifest(mutate((m) => (m.enabled_operations = [])))
        ?.enabled_operations,
    ).toEqual([]);
  });
});

describe('sha256Hex', () => {
  it('hashes the exact utf-8 bytes', () => {
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(sha256Hex('é')).not.toBe(sha256Hex('é'));
  });
});
