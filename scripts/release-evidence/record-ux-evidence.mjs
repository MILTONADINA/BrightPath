#!/usr/bin/env node
/**
 * Feature 40 US-40.4 / FR-005 / FR-014: release-evidence tooling writer for
 * the CONTROL_PLANE table public.ux_evidence_records.
 *
 * Appends exactly one validated evidence record under the least-privilege
 * NOLOGIN role bp_release_evidence_writer (INSERT only). The connection string
 * is supplied at runtime by the operator, either with --database-url or the
 * BP_RELEASE_EVIDENCE_DATABASE_URL environment variable. This tool never reads
 * .env files and never prints the connection string.
 *
 * Usage:
 *   node scripts/release-evidence/record-ux-evidence.mjs \
 *     --journey-id <id> --kind <KIND> --artifact-digest <sha256 hex> \
 *     --result PASS|FAIL [--device <model>] [--locale <code>] \
 *     [--database-url <url>] [--dry-run]
 *
 * Refusals (exit 2): unknown kind, missing or malformed sha256 digest
 * (screenshots and mockups included), unknown result, malformed journey id,
 * device or locale, or any personal-data-shaped field.
 */
import { pathToFileURL } from 'node:url';

export const UX_EVIDENCE_KINDS = Object.freeze([
  'WIREFLOW_REVIEW',
  'USABILITY_SESSION',
  'DEPLOYED_SYNTHETIC',
  'OBSERVATION_WINDOW',
]);
/** Recorded only so the gate can refuse them as release evidence. */
export const UX_INSUFFICIENT_ARTIFACTS = Object.freeze([
  'COMPONENT_TEST',
  'SCREENSHOT',
  'MOCKUP',
  'DEVELOPER_RUN',
]);
const KNOWN_KINDS = new Set([...UX_EVIDENCE_KINDS, ...UX_INSUFFICIENT_ARTIFACTS]);
const DIGEST = /^[a-f0-9]{64}$/;
const JOURNEY = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const LOCALE = /^[A-Za-z]{2,3}([_-][A-Za-z0-9]{2,8})*$/;
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const PHONE = /\+?\d[\d\s-]{7,}\d/;
const WRITER_ROLE = 'bp_release_evidence_writer';

export class EvidenceRefusal extends Error {}

/** Validates and normalises one record; throws EvidenceRefusal. */
export function validateEvidence(input) {
  const kind = String(input.kind ?? '').trim();
  if (!KNOWN_KINDS.has(kind)) throw new EvidenceRefusal(`unknown kind: ${kind || '(empty)'}`);
  const digest = String(input.artifact_digest ?? '').trim().toLowerCase();
  if (!DIGEST.test(digest)) {
    throw new EvidenceRefusal(
      kind === 'SCREENSHOT' || kind === 'MOCKUP'
        ? `${kind} artifact refused: a sha256 artifact_digest is required`
        : 'artifact_digest must be a sha256 hex digest (64 lowercase hex characters)',
    );
  }
  const journey = String(input.journey_id ?? '').trim();
  if (!JOURNEY.test(journey)) throw new EvidenceRefusal('journey_id is malformed');
  const result = String(input.result ?? '').trim().toUpperCase();
  if (result !== 'PASS' && result !== 'FAIL') throw new EvidenceRefusal('result must be PASS or FAIL');
  const device = input.device == null || input.device === '' ? null : String(input.device).trim();
  if (device !== null && (device.length === 0 || device.length > 120 || /[\u0000-\u001f\u007f]/.test(device))) {
    throw new EvidenceRefusal('device is malformed');
  }
  if (device !== null && (EMAIL.test(device) || PHONE.test(device))) {
    throw new EvidenceRefusal('device must be a model label, not personal data');
  }
  const locale = input.locale == null || input.locale === '' ? null : String(input.locale).trim();
  if (locale !== null && !LOCALE.test(locale)) throw new EvidenceRefusal('locale is malformed');
  if (EMAIL.test(journey) || PHONE.test(journey)) {
    throw new EvidenceRefusal('journey_id must not carry personal data');
  }
  return { journey_id: journey, kind, artifact_digest: digest, device, locale, result };
}

export function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dry-run') {
      out.dryRun = true;
      continue;
    }
    if (!a.startsWith('--')) throw new EvidenceRefusal(`unexpected argument: ${a}`);
    const key = a.slice(2).replace(/-/g, '_');
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) throw new EvidenceRefusal(`missing value for ${a}`);
    out[key] = value;
    i += 1;
  }
  return out;
}

/** Appends one record inside a transaction under the writer role. */
export async function appendEvidence(record, databaseUrl, clientFactory) {
  if (!databaseUrl) {
    throw new EvidenceRefusal('a connection string is required (--database-url or BP_RELEASE_EVIDENCE_DATABASE_URL)');
  }
  const makeClient =
    clientFactory ?? (async (url) => new (await import('pg')).default.Client({ connectionString: url }));
  const client = await makeClient(databaseUrl);
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL ROLE ${WRITER_ROLE}`);
    await client.query(
      `INSERT INTO public.ux_evidence_records
         (journey_id, kind, artifact_digest, device, locale, result)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [record.journey_id, record.kind, record.artifact_digest, record.device, record.locale, record.result],
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}

export async function main(argv = process.argv.slice(2), env = process.env, log = console) {
  try {
    const args = parseArgs(argv);
    const record = validateEvidence(args);
    if (args.dryRun) {
      log.log(JSON.stringify({ ok: true, dry_run: true, record }));
      return 0;
    }
    await appendEvidence(record, args.database_url ?? env.BP_RELEASE_EVIDENCE_DATABASE_URL);
    log.log(JSON.stringify({ ok: true, record }));
    return 0;
  } catch (err) {
    if (err instanceof EvidenceRefusal) {
      log.error(`refused: ${err.message}`);
      return 2;
    }
    // Never echo the driver error verbatim: it may include the connection target.
    log.error(`write failed: ${err && err.code ? err.code : 'unknown_error'}`);
    return 1;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().then((code) => {
    process.exitCode = code;
  });
}
