import { generateKeyPairSync, sign, type KeyObject } from 'crypto';
import {
  type ReleaseQuorumAction,
  type ReleaseSignerRole,
  type ReleaseTrustRegistry,
  type ReleaseTrustedKey,
} from '../../common/release-trust-registry';
import type { ReleaseCommitFacts } from '../../cohort-profiles/release-ancestry.helper';
const HOUR = 60 * 60 * 1000;
const D = (c: string) => c.repeat(64);
const C40 = (c: string) => c.repeat(40);
const RELEASE = C40('1');
const MAIN_PREV = C40('2');
const DEV_HEAD = C40('3');
const RECONCILE = C40('4');
const DEV_TIP = C40('5');

type Pair = { publicKey: KeyObject; privateKey: KeyObject };
const pairs = new Map<string, Pair>();
const pairFor = (id: string): Pair => {
  if (!pairs.has(id)) pairs.set(id, generateKeyPairSync('ed25519'));
  return pairs.get(id)!;
};
const trusted = (
  key_id: string,
  roles: ReleaseSignerRole[],
  over: Partial<ReleaseTrustedKey> = {},
): ReleaseTrustedKey => ({
  key_id,
  algorithm: 'ed25519',
  public_key_pem: pairFor(key_id)
    .publicKey.export({ type: 'spki', format: 'pem' })
    .toString(),
  roles,
  valid_from: '2020-01-01T00:00:00Z',
  valid_until: '2099-01-01T00:00:00Z',
  revoked_at: null,
  ...over,
});

const NOW = Date.now();
const KEYS = [
  trusted('approver-1', ['release_approver']),
  trusted('approver-2', ['release_approver']),
  trusted('promoter-1', ['promoter']),
  trusted('emergency-1', ['emergency_disable']),
  trusted('attester-1', ['build_attester']),
  trusted('revoked-1', ['release_approver'], {
    revoked_at: '2021-01-01T00:00:00Z',
  }),
  trusted('expired-1', ['release_approver'], {
    valid_until: '2021-01-01T00:00:00Z',
  }),
  trusted('rotation-old', ['release_approver'], {
    valid_until: new Date(NOW + HOUR).toISOString(),
  }),
  trusted('rotation-new', ['release_approver'], {
    valid_from: new Date(NOW - HOUR).toISOString(),
  }),
];
export const registry = (
  quorum: Partial<Record<ReleaseQuorumAction, number>> = {},
): ReleaseTrustRegistry => ({
  registry_version: 7,
  keys: KEYS,
  quorum: {
    ADMIT: { role: 'release_approver', threshold: quorum.ADMIT ?? 1 },
    ACTIVATE: { role: 'promoter', threshold: 1 },
    SUSPEND: { role: 'emergency_suspend', threshold: 1 },
    REVOKE: { role: 'emergency_disable', threshold: 1 },
    ROLLBACK: { role: 'emergency_disable', threshold: 1 },
  },
});

const BINDINGS = {
  jurisdiction: 'KE',
  institution: 'secondary-day',
  locale: 'en',
  device: 'entry-android-3gb',
  identity: 'staff-portal',
  provider: 'none',
  journey_data_owner: 'school-admin',
};
export const manifestBytes = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    schema_version: 1,
    manifest_id: 'm-6',
    sequence: 6,
    predecessor_digest: D('a'),
    not_before: '2020-01-01T00:00:00Z',
    not_after: '2099-01-01T00:00:00Z',
    target_environment: 'staging',
    cohort_key: 'first-school',
    profile: {
      profile_key: 'first-school-portal-v1',
      version: 2,
      bindings: BINDINGS,
    },
    artifact_set_digest: D('b'),
    operation_catalogue_digest: D('c'),
    dependency_graph_digest: D('d'),
    configuration_digest: D('e'),
    evidence_digest: D('f'),
    issuer: 'release-lane',
    provenance: { commit_sha: RELEASE, ci_run_ref: 'run-1' },
    controls: { suspendable: true, revocable: true, rollback_to_digest: null },
    enabled_operations: [],
    ...over,
  });
export const sig = (payload: string, key_id: string, signer = key_id) => ({
  key_id,
  algorithm: 'ed25519',
  signature: sign(
    null,
    Buffer.from(payload),
    pairFor(signer).privateKey,
  ).toString('base64'),
});

export const cleanFacts = (
  over: Partial<ReleaseCommitFacts> = {},
): ReleaseCommitFacts => ({
  commit_sha: RELEASE,
  parents: [MAIN_PREV, DEV_HEAD],
  on_main: true,
  previous_main_head: MAIN_PREV,
  promoted_dev_head: DEV_HEAD,
  reconciliation: {
    commit_sha: RECONCILE,
    parents: [DEV_TIP, RELEASE],
    reachable_from_dev: true,
  },
  ci_receipt: { commit_sha: RELEASE, run_ref: 'run-1', conclusion: 'success' },
  ...over,
});
