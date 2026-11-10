/**
 * Emit-time signal admission and redaction (feature 08 FR-004, FR-008,
 * BP-BLUEPRINT-0433-FRESH028-AC-001, BP-BLUEPRINT-0157-R01-AC-001). Pure.
 *
 * Only the approved fields survive, each through its typed transform; there is
 * no free-text transform, so a raw email, phone, IP, user agent, token,
 * exception text, learner or payment value cannot pass. Unapproved fields,
 * unapproved label values and the wrong artifact identity drop the event.
 */

export interface ApprovedSignalField {
  name: string;
  transform: 'OPAQUE_ID' | 'CATEGORY' | 'NUMBER' | 'BOOLEAN';
  allowed_values?: string[];
}

export interface ApprovedSignalInventory {
  outcome_values: string[];
  fields: ApprovedSignalField[];
  labels: { name: string; allowed_values: string[] }[];
}

export interface SignalEmission {
  outcome: string;
  value?: number | null;
  labels?: Record<string, unknown>;
  fields?: Record<string, unknown>;
  artifact_sha: string;
}

export type SignalDropReason =
  | 'FIELD_UNAPPROVED'
  | 'CARDINALITY_UNBOUNDED'
  | 'OUTCOME_UNAPPROVED'
  | 'VALUE_INVALID'
  | 'ARTIFACT_MISMATCH';

export type SignalAdmission =
  | {
      accepted: true;
      outcome: string;
      value: number | null;
      labels: Record<string, string>;
      fields: Record<string, string | number | boolean>;
    }
  | { accepted: false; reason: SignalDropReason };

const OPAQUE_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ARTIFACT_SHA = /^[0-9a-f]{7,64}$/;

function transformField(
  field: ApprovedSignalField,
  raw: unknown,
): string | number | boolean | undefined {
  switch (field.transform) {
    case 'OPAQUE_ID':
      return typeof raw === 'string' && OPAQUE_ID.test(raw)
        ? raw.toLowerCase()
        : undefined;
    case 'CATEGORY':
      return typeof raw === 'string' &&
        (field.allowed_values ?? []).includes(raw)
        ? raw
        : undefined;
    case 'NUMBER':
      return typeof raw === 'number' && Number.isFinite(raw) ? raw : undefined;
    case 'BOOLEAN':
      return typeof raw === 'boolean' ? raw : undefined;
  }
}

export function admitSignal(
  inventory: ApprovedSignalInventory,
  emission: SignalEmission,
  expectedArtifactSha: string | null,
): SignalAdmission {
  if (
    !expectedArtifactSha ||
    !ARTIFACT_SHA.test(emission.artifact_sha) ||
    emission.artifact_sha !== expectedArtifactSha
  )
    return { accepted: false, reason: 'ARTIFACT_MISMATCH' };
  if (!inventory.outcome_values.includes(emission.outcome))
    return { accepted: false, reason: 'OUTCOME_UNAPPROVED' };
  const value = emission.value ?? null;
  if (value !== null && !(typeof value === 'number' && Number.isFinite(value)))
    return { accepted: false, reason: 'VALUE_INVALID' };
  const fields: Record<string, string | number | boolean> = {};
  for (const [name, raw] of Object.entries(emission.fields ?? {})) {
    const approved = inventory.fields.find((f) => f.name === name);
    const out = approved ? transformField(approved, raw) : undefined;
    if (out === undefined)
      return { accepted: false, reason: 'FIELD_UNAPPROVED' };
    fields[name] = out;
  }
  const labels: Record<string, string> = {};
  for (const [name, raw] of Object.entries(emission.labels ?? {})) {
    const approved = inventory.labels.find((l) => l.name === name);
    if (!approved) return { accepted: false, reason: 'FIELD_UNAPPROVED' };
    if (typeof raw !== 'string' || !approved.allowed_values.includes(raw))
      return { accepted: false, reason: 'CARDINALITY_UNBOUNDED' };
    labels[name] = raw;
  }
  return { accepted: true, outcome: emission.outcome, value, labels, fields };
}

/** Artifact identity of this deployment, from the build environment only. */
export function runtimeArtifactSha(
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const sha = (
    env.BRIGHTPATH_RELEASE_SHA ??
    env.VERCEL_GIT_COMMIT_SHA ??
    ''
  ).trim();
  return ARTIFACT_SHA.test(sha) ? sha : null;
}
