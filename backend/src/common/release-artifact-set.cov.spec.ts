import {
  type ManifestMember,
  type ObservedMember,
  type PresentMember,
  type ReleaseArtifactManifest,
  REQUIRED_MEMBER_KINDS,
  evaluateArtifactAdmission,
  evaluateHostingReadiness,
  evaluateVerificationRun,
  isAbsentMember,
  validateManifest,
} from './release-artifact-set.helper';
import { sha256Digest } from './graph-surface-contracts-policy-helper';

const TREE = 'e'.repeat(40);
const ABSENT = new Set([
  'android_binary',
  'ios_binary',
  'edge_functions',
  'cron',
  'queue',
]);

function buildManifest(
  seed: string,
  environment = 'staging',
): ReleaseArtifactManifest {
  const members: ManifestMember[] = REQUIRED_MEMBER_KINDS.map((kind) =>
    ABSENT.has(kind)
      ? { kind, naReceipt: `N/A:FIRST_SCHOOL_PORTAL_V1-${kind}` }
      : {
          kind,
          name: kind,
          mediaType: 'application/octet-stream',
          digest: sha256Digest(`${seed}:${kind}`),
          provenance: {
            sourceTreeHash: TREE,
            builder: 'ci-attested',
            receiptRef: `prov-${kind}`,
          },
          compatibility: { min: '1.0.0', max: '1.9.0' },
          environment,
        },
  );
  return {
    environment,
    treeHash: TREE,
    catalogueDigest: sha256Digest('catalogue'),
    members,
  };
}

const observe = (m: ReleaseArtifactManifest): ObservedMember[] =>
  m.members
    .filter((x): x is PresentMember => !isAbsentMember(x))
    .map((x) => ({ kind: x.kind, name: x.name, digest: x.digest }));

const reasons = (f: readonly { reason: string; subject?: string }[]) =>
  f.map((x) => x.reason);

describe('release artifact set coverage gaps', () => {
  it('flags a duplicate present member beside an N/A receipt for the same kind', () => {
    const m = buildManifest('a');
    const na = m.members.find((x) => isAbsentMember(x))!;
    const dup: ManifestMember = {
      ...(m.members.find((x) => !isAbsentMember(x)) as PresentMember),
      kind: na.kind,
      name: 'x',
    };
    const findings = validateManifest({ ...m, members: [...m.members, dup] });
    expect(reasons(findings)).toContain('artifact_member_duplicate');
  });

  it('flags a member without a compatibility range', () => {
    const m = buildManifest('a');
    const members = m.members.map((x, i) =>
      i === 0 && !isAbsentMember(x)
        ? ({ ...x, compatibility: { min: '', max: '' } } as PresentMember)
        : x,
    );
    const first = members.findIndex((x) => !isAbsentMember(x));
    members[first] = {
      ...(members[first] as PresentMember),
      compatibility: { min: '', max: '' },
    };
    expect(reasons(validateManifest({ ...m, members }))).toContain(
      'artifact_member_invalid',
    );
  });

  it('orders versions by every segment, treating missing segments as zero', () => {
    const m = buildManifest('a');
    const present = m.members.filter(
      (x): x is PresentMember => !isAbsentMember(x),
    );
    const declaredVersions = Object.fromEntries(
      present.map((p) => [p.kind, '1.0.0.0']),
    );
    const ok = evaluateArtifactAdmission({
      candidate: m,
      observed: present.map((x) => ({
        kind: x.kind,
        name: x.name,
        digest: x.digest,
      })),
      previousAdmitted: null,
      targetEnvironment: 'staging',
      declaredVersions: declaredVersions as never,
    });
    expect(ok.admitted).toBe(true);
    expect(ok.serving).toBe(m);
  });

  it('reports a duplicate observed member, absent schema version and mismatched versions', () => {
    const m = buildManifest('a');
    const present = m.members.filter(
      (x): x is PresentMember => !isAbsentMember(x),
    );
    const observed: ObservedMember[] = present.map((x) => ({
      kind: x.kind,
      name: x.name,
      digest: x.digest,
    }));
    observed.push(observed[0]);
    const verdict = evaluateArtifactAdmission({
      candidate: m,
      observed,
      previousAdmitted: null,
      targetEnvironment: 'staging',
      versions: { openapiVersion: '1', sdkVersion: '1', schemaVersion: '' },
    });
    expect(verdict.admitted).toBe(false);
    expect(verdict.serving).toBeNull();
    expect(verdict.servingDigest).toBeNull();
    expect(reasons(verdict.findings)).toEqual(
      expect.arrayContaining([
        'artifact_member_duplicate',
        'artifact_version_mismatch',
      ]),
    );
    expect(
      verdict.findings.some((f) => f.subject.includes('schema:absent')),
    ).toBe(true);
  });

  it('reports a hostname declared by an unparseable origin as undeclared', () => {
    const r = evaluateHostingReadiness({
      project: 'p',
      team: 't',
      plan: 'pro',
      region: 'fra1',
      cronLimit: 2,
      declaredOrigins: ['not a url'],
      originReceipts: { 'not a url': 'rcpt' },
      hostname: 'app.example.test',
    });
    expect(r.ready).toBe(false);
    expect(
      r.findings.some((f) =>
        f.subject.includes('hostname_undeclared:app.example.test'),
      ),
    ).toBe(true);
  });

  it('reports a check that ran with logs and cases but failed', () => {
    const digest = sha256Digest('x');
    const r = evaluateVerificationRun({
      requiredChecks: ['unit'],
      checks: [
        {
          id: 'unit',
          status: 'fail',
          casesRun: 3,
          logDigest: digest,
          masked: false,
        },
      ],
      testedArtifactDigest: digest,
      deployedArtifactDigest: digest,
    });
    expect(r.valid).toBe(false);
    expect(r.findings.map((f) => f.subject)).toEqual(['unit:failed']);
  });
});
