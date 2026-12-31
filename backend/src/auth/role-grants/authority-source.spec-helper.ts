import { generateKeyPairSync, sign } from 'node:crypto';
import { signingPayload } from '../../release-authority/release-authority-canonical.helper';
import type {
  BootPolicy,
  DeploymentTarget,
} from '../../release-authority/release-authority.types';
import { OPERATOR_ROSTER_SCHEMA } from './authority-operator-roster.helper';
import type {
  OperatorRosterMarkStore,
  RosterMark,
  SchoolNomination,
  TenantOwnerRecord,
  TenantOwnerStepUp,
} from './authority-source.ports';

export const NOW = new Date('2026-12-22T12:00:00.000Z');
const at = (ms: number) => new Date(NOW.getTime() + ms);

export function nomination(
  change: Partial<SchoolNomination> = {},
): SchoolNomination {
  return {
    tenantId: 't1',
    schoolId: 's1',
    family: 'research.ethics.approve',
    personId: 'p1',
    namedBy: 'p2',
    namerSchoolId: 's1',
    effectiveFrom: at(-60_000),
    effectiveTo: at(60_000),
    revokedAt: null,
    ...change,
  };
}

export function ownerRecord(
  change: Partial<TenantOwnerRecord> = {},
): TenantOwnerRecord {
  return {
    tenantId: 't1',
    ownerPersonId: 'p1',
    recordedAt: at(-60_000),
    endedAt: null,
    ...change,
  };
}

export function stepUp(
  change: Partial<TenantOwnerStepUp> = {},
): TenantOwnerStepUp {
  return {
    personId: 'p1',
    tenantId: 't1',
    capability: 'school.create',
    factor: 'TOTP',
    verifiedAt: at(-60_000),
    expiresAt: at(60_000),
    ...change,
  };
}

/** One shared mark, as every instance of a deployment would see it. */
export function memoryRosterMark(): OperatorRosterMarkStore {
  let mark: RosterMark | null = null;
  return {
    read: () => Promise.resolve(mark),
    raise: (verified) => {
      if (!mark || verified.sequence > mark.sequence) mark = { ...verified };
      return Promise.resolve(mark);
    },
  };
}

interface RosterOptions {
  sequence?: unknown;
  entry?: Record<string, unknown>;
  personId?: string;
  capabilities?: readonly string[];
  foreignSigner?: boolean;
  keyRevoked?: boolean;
  keyRole?: string;
  unsigned?: boolean;
  issuedAt?: Date;
  expiresAt?: Date;
  /** Replaces the whole entry list before signing. */
  rawEntries?: unknown[];
  /** The target the body names; `undefined` leaves it out (FR-065). */
  target?: unknown;
  /** The targets the installed boot policy names. */
  installed?: readonly DeploymentTarget[];
}

export const INSTALLED_TARGET: DeploymentTarget = {
  kind: 'SELF_HOSTED',
  instance_id: 'instance-1',
  environment: 'production',
};

/** A roster signed with a throwaway key, and anchors that name that key. */
export function rosterFixture(options: RosterOptions = {}) {
  const keys = generateKeyPairSync('ed25519');
  const signer = options.foreignSigner
    ? generateKeyPairSync('ed25519').privateKey
    : keys.privateKey;
  const anchors = {
    keys: [
      {
        key_id: 'owner-1',
        algorithm: 'ed25519',
        public_key: keys.publicKey
          .export({ type: 'spki', format: 'der' })
          .toString('base64'),
        roles: [options.keyRole ?? 'OWNER_APPROVER'],
        revoked: options.keyRevoked ?? false,
      },
    ],
    quorum: { APPROVE_WIDENING: { role: 'OWNER_APPROVER', threshold: 1 } },
    deployment_targets: [...(options.installed ?? [INSTALLED_TARGET])],
  } as BootPolicy;
  const body = {
    schema: OPERATOR_ROSTER_SCHEMA,
    target: 'target' in options ? options.target : INSTALLED_TARGET,
    // Present but undefined is dropped by JSON: a body with no sequence.
    sequence: 'sequence' in options ? options.sequence : 1,
    issued_at: (options.issuedAt ?? at(-120_000)).toISOString(),
    expires_at: (options.expiresAt ?? at(3_600_000)).toISOString(),
    entries: options.rawEntries ?? [
      {
        person_id: options.personId ?? 'op-1',
        capabilities: options.capabilities ?? ['release.manifest.admit'],
        effective_from: at(-60_000).toISOString(),
        expires_at: at(60_000).toISOString(),
        revoked: false,
        ...options.entry,
      },
    ],
  };
  const signature = sign(
    null,
    signingPayload(OPERATOR_ROSTER_SCHEMA, body),
    signer,
  ).toString('base64');
  const record = JSON.stringify({
    body,
    signatures: options.unsigned
      ? []
      : [{ key_id: 'owner-1', algorithm: 'ed25519', signature }],
  });
  const revokedKeyIds: ReadonlySet<string> = new Set();
  return { current: () => ({ record, anchors, revokedKeyIds }) };
}
