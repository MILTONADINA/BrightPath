/**
 * Feature 30 FR-091: the platform-operator roster. It reuses the owner-receipt
 * verification (closed envelope, domain-separated payload, an
 * OWNER_APPROVER key of the installed boot policy revoked neither there nor at
 * runtime) under its own schema, so a
 * signature over any other release document never counts as a roster.
 */
import { createHash } from 'node:crypto';
import {
  parseEnvelope,
  quorumFindings,
} from '../../release-authority/manifest-admission.helper';
import {
  deploymentTargetFindings,
  isPlainObject,
  sameTarget,
  signingPayload,
} from '../../release-authority/release-authority-canonical.helper';
import type {
  BootPolicy,
  DeploymentTarget,
} from '../../release-authority/release-authority.types';
import type { OperatorRoster, RosterMark } from './authority-source.ports';
import type { AuthorityRefusal } from './authority-source.rules.helper';

export const OPERATOR_ROSTER_SCHEMA = 'brightpath.platform-operator-roster.v1';
const BODY_KEYS = [
  'schema',
  'target',
  'sequence',
  'issued_at',
  'expires_at',
  'entries',
] as const;
const ENTRY_KEYS = [
  'capabilities',
  'effective_from',
  'expires_at',
  'person_id',
  'revoked',
].join();

interface RosterEntry {
  person_id: string;
  capabilities: readonly unknown[];
  effective_from: unknown;
  expires_at: unknown;
  revoked: boolean;
}

function isEntry(value: unknown): value is RosterEntry {
  if (!isPlainObject(value)) return false;
  if (Object.keys(value).sort().join() !== ENTRY_KEYS) return false;
  return (
    typeof value.person_id === 'string' &&
    Array.isArray(value.capabilities) &&
    typeof value.revoked === 'boolean'
  );
}

/** An unreadable instant parses to NaN and so is never current. */
function current(now: Date, from: unknown, to: unknown): boolean {
  return (
    Date.parse(String(from)) <= now.getTime() &&
    now.getTime() < Date.parse(String(to))
  );
}

export interface VerifiedRoster extends RosterMark {
  entries: readonly RosterEntry[];
}

/**
 * FR-065: the body names the one target the installed boot policy names. A
 * policy naming none or several cannot say which deployment this is.
 */
function forThisDeployment(anchors: BootPolicy, target: unknown): boolean {
  const installed = anchors.deployment_targets;
  return (
    installed?.length === 1 &&
    isDeploymentTarget(target) &&
    sameTarget(target, installed[0])
  );
}

function isDeploymentTarget(value: unknown): value is DeploymentTarget {
  return deploymentTargetFindings(value, 'target').length === 0;
}

/** A roster that verifies now, with its signed order (FR-053), or null. */
export function verifyOperatorRoster(
  roster: OperatorRoster | null,
  now: Date,
): VerifiedRoster | null {
  if (!roster) return null;
  const env = parseEnvelope(roster.record, BODY_KEYS, OPERATOR_ROSTER_SCHEMA);
  if (!env.ok) return null;
  const { findings } = quorumFindings(
    'APPROVE_WIDENING',
    OPERATOR_ROSTER_SCHEMA,
    env.body,
    env.signatures,
    {
      ...roster.anchors,
      keys: roster.anchors.keys.filter(
        (k) => !roster.revokedKeyIds.has(k.key_id),
      ),
    },
  );
  if (findings.length > 0) return null;
  if (!forThisDeployment(roster.anchors, env.body.target)) return null;
  const { sequence, issued_at, expires_at, entries } = env.body;
  if (!current(now, issued_at, expires_at)) return null;
  if (!Array.isArray(entries) || !entries.every(isEntry)) return null;
  if (typeof sequence !== 'number') return null;
  if (!Number.isSafeInteger(sequence) || sequence < 1) return null;
  const digest = createHash('sha256')
    .update(signingPayload(OPERATOR_ROSTER_SCHEMA, env.body))
    .digest('hex');
  return { sequence, digest, entries };
}

/** Null when the verified roster names the person for exactly this capability. */
export function operatorEntryRefusal(
  verified: VerifiedRoster,
  personId: string,
  capability: string,
  now: Date,
): AuthorityRefusal | null {
  const named = verified.entries.filter(
    (e) => e.person_id === personId && e.capabilities.includes(capability),
  );
  if (named.length === 0) return 'NOT_ON_ROSTER';
  // One revoked entry ends the capability for that person in this roster.
  if (named.some((e) => e.revoked)) return 'ROSTER_ENTRY_REVOKED';
  return named.some((e) => current(now, e.effective_from, e.expires_at))
    ? null
    : 'ROSTER_ENTRY_NOT_CURRENT';
}
