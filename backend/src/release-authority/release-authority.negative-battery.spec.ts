/**
 * ADR-007 (PR #631) work package 3: one consolidated negative-case battery for
 * manifest admission. Every case starts from the valid signed fixture in
 * testing/release-authority.fixtures.ts, applies exactly one tampering and is
 * refused with the expected typed finding. The last cases admit the untampered
 * fixtures, so a battery that stopped refusing would fail loudly rather than
 * pass vacuously.
 */
import {
  admitArtifactManifest,
  admitProfileManifest,
  manifestDigest,
  type AdmissionContext,
} from './manifest-admission.helper';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  TEST_CATALOGUE_DIGEST,
  TEST_CATALOGUE_IDS,
  TEST_OPS,
  TEST_TARGET,
  signEnvelope,
  testArtifactBody,
  testBuildObservation,
  testPolicy,
  testProfileBody,
  testProfileContract,
  testSigner,
  type TestSigner,
} from './testing/release-authority.fixtures';

type AdmissionKind = 'ARTIFACT' | 'PROFILE';
type WireBody = Record<string, unknown>;

const [readOp, writeOp] = TEST_OPS;
const EVIDENCE_DIGEST = sha256Digest('evidence');
const NOW = new Date('2026-06-01T00:00:00Z');

const artifactSigner = testSigner('battery-artifact');
const profileSigner = testSigner('battery-profile');
const attackerSigner = testSigner('battery-attacker');

const ARTIFACT_DIGEST = manifestDigest(testArtifactBody());

function context(): AdmissionContext {
  return {
    policy: testPolicy([
      { signer: artifactSigner, roles: ['ARTIFACT_SIGNER'] },
      { signer: profileSigner, roles: ['PROFILE_SIGNER'] },
    ]),
    policy_digest: sha256Digest('policy'),
    target: TEST_TARGET,
    catalogue_digest: TEST_CATALOGUE_DIGEST,
    catalogue_ids: TEST_CATALOGUE_IDS,
    observed_build: testBuildObservation(),
    profile_contract: testProfileContract(),
    now: NOW,
  };
}

interface Fixture {
  readonly body: WireBody;
  readonly ctx: AdmissionContext;
}

/** One tampering: a replaced body (re-signed), replaced raw bytes, or a replaced trusted context. */
type Tamper = (fixture: Fixture) => {
  body?: WireBody;
  bytes?: string;
  ctx?: AdmissionContext;
};

interface NegativeCase {
  readonly name: string;
  readonly admission: AdmissionKind;
  readonly tamper: Tamper;
  readonly finding: string;
}

function fixture(admission: AdmissionKind): Fixture {
  return admission === 'ARTIFACT'
    ? { body: { ...testArtifactBody() }, ctx: context() }
    : { body: { ...testProfileBody(ARTIFACT_DIGEST) }, ctx: context() };
}

/** Signs the exact wire body a case submits, so tampering is what admission sees. */
function signWire(body: WireBody, signer: TestSigner): string {
  const schema = body.schema;
  if (typeof schema !== 'string')
    throw new Error('battery fixture body is missing its schema');
  return signEnvelope({ ...body, schema }, [signer]);
}

function membersOf(body: WireBody): Record<string, unknown>[] {
  const value = body.members;
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
}

function bindingsOf(body: WireBody): Record<string, unknown>[] {
  const value = body.evidence_bindings;
  return Array.isArray(value) ? (value as Record<string, unknown>[]) : [];
}

function admit(kind: AdmissionKind, tamper: Tamper) {
  const base = fixture(kind);
  const applied = tamper(base);
  const body = applied.body ?? base.body;
  const bytes =
    applied.bytes ??
    signWire(body, kind === 'ARTIFACT' ? artifactSigner : profileSigner);
  const ctx = applied.ctx ?? base.ctx;
  return kind === 'ARTIFACT'
    ? admitArtifactManifest(bytes, ctx)
    : admitProfileManifest(bytes, ctx, new Set([ARTIFACT_DIGEST]), null);
}

function findings(kind: AdmissionKind, tamper: Tamper): string[] {
  const result = admit(kind, tamper);
  expect(result.ok).toBe(false);
  if (result.ok) throw new Error(`Tampered ${kind} manifest was admitted`);
  return result.findings;
}

const CASES: readonly NegativeCase[] = [
  {
    name: 'an attacker signature answering to a trusted key id',
    admission: 'ARTIFACT',
    tamper: (f) => {
      const envelope = JSON.parse(signWire(f.body, attackerSigner));
      envelope.signatures[0].key_id = artifactSigner.key_id;
      return { bytes: JSON.stringify(envelope) };
    },
    finding: `SIGNATURE_INVALID:${artifactSigner.key_id}`,
  },
  {
    name: 'a signature computed over different bytes',
    admission: 'PROFILE',
    tamper: (f) => {
      const envelope = JSON.parse(signWire(f.body, profileSigner));
      envelope.body.sequence = 2;
      return { bytes: JSON.stringify(envelope) };
    },
    finding: `SIGNATURE_INVALID:${profileSigner.key_id}`,
  },
  {
    name: 'an effective window that already expired',
    admission: 'PROFILE',
    tamper: (f) => ({
      body: { ...f.body, effective_to: '2026-02-01T00:00:00.000Z' },
    }),
    finding: 'EFFECTIVE_WINDOW_EXPIRED',
  },
  {
    name: 'an effective window that only begins in the future',
    admission: 'PROFILE',
    tamper: (f) => ({
      body: {
        ...f.body,
        effective_from: '2027-06-01T00:00:00.000Z',
        effective_to: '2027-12-01T00:00:00.000Z',
      },
    }),
    finding: 'COMPATIBILITY_WINDOW_INVALID',
  },
  {
    name: 'a malformed artifact body field',
    admission: 'ARTIFACT',
    tamper: (f) => ({ body: { ...f.body, client_contracts: 'portal@1' } }),
    finding: 'CLIENT_CONTRACTS_INVALID',
  },
  {
    name: 'a malformed profile body field',
    admission: 'PROFILE',
    tamper: (f) => ({ body: { ...f.body, sequence: 1.5 } }),
    finding: 'SEQUENCE_INVALID',
  },
  {
    name: 'a signed member the build probe never observed',
    admission: 'ARTIFACT',
    tamper: (f) => ({
      body: {
        ...f.body,
        members: [
          ...membersOf(f.body),
          { kind: 'ghost', digest: sha256Digest('ghost') },
        ],
      },
    }),
    finding: 'ARTIFACT_MEMBER_NOT_OBSERVED:ghost',
  },
  {
    name: 'a provenance digest the build probe never reported',
    admission: 'ARTIFACT',
    tamper: (f) => ({
      body: {
        ...f.body,
        provenance_digest: sha256Digest('unobserved-provenance'),
      },
    }),
    finding: 'PROVENANCE_DIGEST_MISMATCH',
  },
  {
    name: 'evidence whose reviewed window expired',
    admission: 'PROFILE',
    tamper: (f) => {
      const contract = f.ctx.profile_contract;
      if (!contract) throw new Error('Fixture admission contract missing');
      const ctx: AdmissionContext = {
        ...f.ctx,
        profile_contract: {
          ...contract,
          evidence: {
            ...contract.evidence,
            [EVIDENCE_DIGEST]: {
              effective_from: '2026-01-01T00:00:00.000Z',
              effective_to: '2026-02-01T00:00:00.000Z',
            },
          },
        },
      };
      return { ctx };
    },
    finding: `EVIDENCE_STALE:${EVIDENCE_DIGEST}`,
  },
  {
    name: 'a tagged scope that differs from the reviewed scope',
    admission: 'PROFILE',
    tamper: (f) => ({
      body: { ...f.body, scope: { kind: 'TENANT', tenant_id: 'tenant-2' } },
    }),
    finding: 'TAGGED_SCOPE_MISMATCH',
  },
  {
    name: 'a surface/channel pair that differs from the reviewed one',
    admission: 'PROFILE',
    tamper: (f) => ({
      body: {
        ...f.body,
        surface_channel: { surface: 'PWA', channel: 'pwa-production' },
      },
    }),
    finding: 'SURFACE_CHANNEL_MISMATCH',
  },
  {
    name: 'a credential channel the reviewed matrix never admitted',
    admission: 'PROFILE',
    tamper: (f) => {
      const channels = f.body.credential_channels as Record<string, string[]>;
      return {
        body: {
          ...f.body,
          credential_channels: {
            ...channels,
            [readOp]: [...channels[readOp], 'BEARER'],
          },
        },
      };
    },
    finding: `CREDENTIAL_CHANNEL_NOT_ADMITTED:${readOp}`,
  },
  {
    name: 'a policy limit widened past the reviewed exact value',
    admission: 'PROFILE',
    tamper: (f) => ({
      body: { ...f.body, policy_limits: { max_response_bytes: 65537 } },
    }),
    finding: 'POLICY_LIMITS_MISMATCH',
  },
  {
    name: 'an erased catalogue dependency',
    admission: 'PROFILE',
    tamper: (f) => ({ body: { ...f.body, dependencies: {} } }),
    finding: `CATALOGUE_DEPENDENCIES_MISMATCH:${writeOp}`,
  },
  {
    name: 'an unapproved N/A disposition on a requirement binding',
    admission: 'PROFILE',
    tamper: (f) => {
      const [first, ...rest] = bindingsOf(f.body);
      return {
        body: {
          ...f.body,
          evidence_bindings: [
            { ...(first as Record<string, unknown>), disposition: 'N/A' },
            ...rest,
          ],
        },
      };
    },
    finding: 'NA_RULE_NOT_APPROVED',
  },
];

it.each(CASES)(
  'refuses exactly one tampering: $name',
  ({ admission, tamper, finding }) => {
    expect(findings(admission, tamper)).toContain(finding);
  },
);

it.each(['ARTIFACT', 'PROFILE'] as const)(
  'admits the untampered signed %s fixture',
  (kind) => {
    const result = admit(kind, () => ({}));
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.findings.join(','));
    expect(result.receipt.kind).toBe(kind);
    expect(result.receipt.manifest_digest).toBe(
      manifestDigest(
        kind === 'ARTIFACT'
          ? testArtifactBody()
          : testProfileBody(ARTIFACT_DIGEST),
      ),
    );
  },
);
