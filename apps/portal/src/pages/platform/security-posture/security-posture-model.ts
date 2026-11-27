/**
 * Feature 80 posture view: copy catalogue and pure view-model rules.
 * English only in V1; every user-visible string lives here (no concatenated
 * sentences in components; evidence kinds render as their backend codes).
 * Pure functions so the row tests can pin the rules directly.
 */
import {
  CODES,
  EVIDENCE_KINDS,
  KEY_PURPOSES,
  type EvidenceItem,
  type EvidenceKind,
  type KeyPurpose,
  type KeyVersion,
  type PostureRequestError,
  type ReleaseEvidence,
} from './security-posture-api';

export const COPY = {
  title: 'Platform security posture',
  subtitle: 'Key versions, secret inventory and release evidence for the running artifacts.',
  offline: 'You are offline. Rotation and approval are online-only and are disabled until you reconnect.',
  deniedTitle: 'You do not have access to the security posture',
  deniedBody: 'This view needs the platform security capability. Ask the platform owner if you need it.',
  errorTitle: 'This information could not be loaded',
  errorBody: 'Nothing is shown as passing while it cannot be loaded. Try again.',
  correlation: 'Correlation id',
  retry: 'Try again',
  throttled: 'Too many requests. Wait a minute, then try again.',
  keysTitle: 'Key versions by purpose',
  keysEmpty: 'No key versions are recorded. Treat the keyring as unverified.',
  noActive: 'No active version',
  noSchedule: 'No schedule recorded',
  noRotation: 'Not rotated until a re-encryption procedure exists',
  overdueDays: (days: number) => `Overdue by ${days} days`,
  daysLeft: (days: number) => `${days} days`,
  evidenceTitle: 'Release evidence',
  evidenceSurface: 'Surface',
  evidenceEmpty: 'No evidence recorded for this artifact',
  evidenceBlocked: 'No scan evidence for this artifact. Treat this release as blocked.',
  evidenceIncomplete: 'Evidence is incomplete or failing. Treat this release as blocked.',
  evidenceComplete: 'All required evidence passed for this artifact.',
  notVerified: 'Not verified after activation',
  evidenceMissingKind: 'No evidence',
  inventoryTitle: 'Secret inventory',
  inventoryUnavailable:
    'Secret inventory rows are not available: the backend serves no operator read for them yet. Treat inventory as unverified.',
  inventoryEmpty: 'No secret inventory rows are recorded. Treat inventory as unverified.',
  rotateTitle: 'Request a key rotation',
  rotateHelp:
    'Place the new key version in the approved store first. Enter only its key id and 12-character fingerprint prefix, never the key.',
  rotateSubmit: 'Request rotation',
  rotatePending: 'Rotation requested. A second operator must approve it within 24 hours. Share this request id:',
  approveTitle: 'Approve a pending rotation',
  approveHelp: 'Enter the request id shared by the requesting operator. You cannot approve your own request.',
  approveSubmit: 'Approve rotation',
  approveDone: 'Rotation approved and applied.',
  unknownOutcome: 'Rotation status unknown; check the posture page.',
  stepUp: 'Confirm your identity again (step-up) and retry within 5 minutes.',
  selfApproval: 'A different operator must approve this rotation.',
  expired: 'This rotation request has expired. Request a new rotation.',
  keyUnavailable: 'This key version cannot be used. Check the key id and the approved store.',
  notSaved: 'This was not saved. Nothing changed. Try again.',
  keyIdInvalid: 'Use 1 to 64 letters, digits, hyphens or underscores.',
  fingerprintInvalid: 'Use exactly 12 lowercase hexadecimal characters.',
  rotationIdInvalid: 'Enter a valid request id.',
  rotationHeading: 'Two-person key rotation',
  pass: 'Pass',
  fail: 'Fail',
  neverRecorded: 'Never recorded',
  loadingKeys: 'Loading key versions',
  loadingEvidence: 'Loading release evidence',
  fields: {
    purpose: 'Purpose',
    newKeyId: 'New key id',
    fingerprintPrefix: 'Fingerprint prefix',
    rotationId: 'Rotation request id',
  },
  tables: {
    keyRotation: 'Key rotation by purpose',
    keyVersions: 'All retained key versions',
    artifactIdentity: 'Artifact identity',
    evidenceByKind: 'Evidence by kind',
    inventory: 'Secret inventory',
  },
  columns: {
    purpose: 'Purpose',
    activeKeyId: 'Active key id',
    lastRotation: 'Last rotation',
    nextRotation: 'Next rotation',
    keyId: 'Key id',
    state: 'State',
    fingerprintPrefix: 'Fingerprint prefix',
    created: 'Created',
    retireAfter: 'Retire after',
    verifiedDigest: 'Verified artifact digest',
    treeHash: 'Source tree hash',
    catalogueDigest: 'Catalogue digest',
    evidence: 'Evidence',
    result: 'Result',
    population: 'Population',
    captured: 'Captured',
    secret: 'Secret',
    environment: 'Environment',
    owner: 'Owner',
    lastRotated: 'Last rotated',
  },
  keyStates: { ACTIVE: 'Active', DECRYPT_ONLY: 'Decrypt only', RETIRED: 'Retired' },
  surfaces: {
    backend: 'Backend',
    portal: 'Portal',
    marketing: 'Marketing',
    android: 'Android app',
    ios: 'iOS app',
  },
} as const;

export type StatusTone = 'pass' | 'fail' | 'warn' | 'info';

/**
 * Rotation cadence per purpose, only where an owner record states one:
 * OPS-KEYS-001-CUSTODY (session keys, 90-day overlap rotation), O-26-1 (cursor
 * MAC key on the OPS-KEYS-001 cadence) and the non-regenerable field key, which
 * is not rotated until a re-encryption procedure exists. Every other purpose
 * has no recorded cadence and shows "No schedule recorded" (never a guess).
 */
export const ROTATION_CADENCE: Readonly<Record<KeyPurpose, number | 'NONE' | null>> = {
  FIELD_ENCRYPTION: 'NONE',
  BFF_SESSION_CUSTODY: 90,
  PASSKEY_MATERIAL: null,
  CURSOR_SIGNING: 90,
  TOKEN_SIGNING: null,
  AUDIT_CHECKPOINT: null,
  BLIND_INDEX: null,
};

export const PURPOSE_LABELS: Readonly<Record<KeyPurpose, string>> = {
  FIELD_ENCRYPTION: 'Field encryption',
  BFF_SESSION_CUSTODY: 'Web session custody',
  PASSKEY_MATERIAL: 'Passkey material',
  CURSOR_SIGNING: 'Cursor signing',
  TOKEN_SIGNING: 'Token signing',
  AUDIT_CHECKPOINT: 'Audit checkpoint',
  BLIND_INDEX: 'Blind index',
};

export interface PurposeSummary {
  purpose: KeyPurpose;
  active: KeyVersion | null;
  versions: KeyVersion[];
  /** The ACTIVE version's creation time: a rotation adds a new ACTIVE version. */
  lastRotation: string | null;
  nextRotation: { tone: StatusTone; text: string };
}

function nextRotationOf(purpose: KeyPurpose, active: KeyVersion | null): PurposeSummary['nextRotation'] {
  const cadence = ROTATION_CADENCE[purpose];
  if (cadence === 'NONE') return { tone: 'info', text: COPY.noRotation };
  if (cadence === null) return { tone: 'warn', text: COPY.noSchedule };
  if (!active) return { tone: 'fail', text: COPY.noActive };
  const remaining = cadence - active.key_version_age_days;
  if (remaining < 0) return { tone: 'fail', text: COPY.overdueDays(Math.abs(remaining)) };
  // No warning window is specified, so a not-yet-due rotation is informational.
  return { tone: 'info', text: COPY.daysLeft(remaining) };
}

/** Groups versions by purpose in catalogue order; purposes with no version are omitted. */
export function summariseKeys(items: readonly KeyVersion[]): PurposeSummary[] {
  return KEY_PURPOSES.flatMap((purpose) => {
    const versions = items.filter((v) => v.purpose === purpose);
    if (versions.length === 0) return [];
    const active = versions.find((v) => v.state === 'ACTIVE') ?? null;
    return [{
      purpose,
      active,
      versions,
      lastRotation: active?.created_at ?? null,
      nextRotation: nextRotationOf(purpose, active),
    }];
  });
}

export interface EvidenceRowView {
  kind: EvidenceKind;
  item: EvidenceItem | null;
  tone: StatusTone;
  label: string;
}

/** Every kind is listed; a missing, failing or zero-population kind is a failure. */
export function evidenceRows(evidence: ReleaseEvidence): EvidenceRowView[] {
  return EVIDENCE_KINDS.map((kind) => {
    const item = evidence.evidence.find((e) => e.kind === kind) ?? null;
    if (!item) return { kind, item, tone: 'fail', label: COPY.evidenceMissingKind };
    const passed = item.result === 'PASS' && item.population_count > 0;
    return { kind, item, tone: passed ? 'pass' : 'fail', label: passed ? COPY.pass : COPY.fail };
  });
}

/** The overall verdict: only a complete, deployment-verified summary passes. */
export function evidenceVerdict(evidence: ReleaseEvidence): { tone: StatusTone; text: string } {
  if (evidence.evidence.length === 0) return { tone: 'fail', text: COPY.evidenceBlocked };
  if (!evidence.complete || evidence.verified_artifact_digest === null)
    return { tone: 'fail', text: COPY.evidenceIncomplete };
  return { tone: 'pass', text: COPY.evidenceComplete };
}

/** Visible message for a failed rotation or approval; never reads as success. */
export function mutationMessage(error: PostureRequestError | null): string {
  if (!error) return COPY.notSaved;
  if (error.networkLost) return COPY.unknownOutcome;
  switch (error.code) {
    case CODES.stepUpRequired:
      return COPY.stepUp;
    case CODES.selfApproval:
      return COPY.selfApproval;
    case CODES.rotationExpired:
      return COPY.expired;
    case CODES.keyVersionUnavailable:
      return COPY.keyUnavailable;
    case CODES.capabilityDenied:
      return COPY.deniedBody;
    default:
      return error.status === 429 ? COPY.throttled : COPY.notSaved;
  }
}

/**
 * Defence in depth: whatever a response holds, the view renders at most a
 * 12-character fingerprint prefix, never a longer value.
 */
export function fingerprintPrefix(value: string | null | undefined): string {
  if (!value) return '—';
  return value.slice(0, 12);
}

export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '—' : date.toISOString().slice(0, 10);
}
