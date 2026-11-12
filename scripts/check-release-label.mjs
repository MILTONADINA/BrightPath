#!/usr/bin/env node
/**
 * Release-label guard (feature 14 FR-009, US-14.6; BP-BLUEPRINT-0028-R02-AC-001,
 * BP-NATIVE-SECURITY-AC-001 server-side clauses).
 *
 * A build may carry the label LOCAL_GREEN freely. RELEASE_READY,
 * PRODUCTION_COMPLETE and ENABLED are refused unless every required receipt
 * (signing, domain, provider, legal, activation) is present for the exact
 * artifact AND each receipt verifies against a configured receipt source. A
 * per-channel label (Android/iOS, market, channel) additionally needs a verified
 * profile_approval receipt for that exact channel covering every distribution
 * control the spec names.
 *
 * Fail closed:
 *   - no receipt source configured  -> every guarded label is refused;
 *   - a receipt whose evidence is an architecture-table mention, a markdown
 *     document, a local build, a CI or test run, or any other self-produced
 *     signal is NOT_A_RECEIPT, whatever it claims;
 *   - unknown labels, platforms, sources, digests or malformed input refuse.
 *
 * A receipt source is an Ed25519 public key with an id and the receipt kinds it
 * may issue. A receipt is valid when its signature verifies over the canonical
 * JSON of {kind, artifact_ref, artifact_digest, issuer, source, issued_at,
 * expires_at, evidence_ref, scope}, its artifact matches, it is not expired at
 * `now` and its source may issue its kind. No source is configured in this
 * repository: signing keys, real stores and legal documents do not exist yet,
 * so the guard refuses every release-ready label until an owner configures one.
 *
 * Usage:
 *   node scripts/check-release-label.mjs --artifact <ref> --label <LABEL> \
 *     --receipts <receipts.json> [--sources <sources.json>] \
 *     [--channel <android|ios>:<market>:<channel>] [--now <ISO instant>]
 *   (--sources falls back to $BP_RELEASE_RECEIPT_SOURCES; nothing else.)
 * Exit 0 = label allowed, 1 = refused (verdict JSON on stdout), 2 = usage error.
 */
import { createPublicKey, verify } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const RELEASE_LABEL_CLAIMS = Object.freeze(['LOCAL_GREEN', 'RELEASE_READY', 'PRODUCTION_COMPLETE', 'ENABLED']);
export const GUARDED_LABELS = Object.freeze(['RELEASE_READY', 'PRODUCTION_COMPLETE', 'ENABLED']);
/** Same order as RELEASE_REQUIRED_RECEIPTS in backend/src/common/graph-domain-persistence-policy-helper.ts. */
export const RELEASE_REQUIRED_RECEIPTS = Object.freeze(['signing', 'domain', 'provider', 'legal', 'activation']);
export const CHANNEL_PLATFORMS = Object.freeze(['android', 'ios']);
/** FR-009: what each market/channel profile approval must independently cover. */
export const CHANNEL_APPROVAL_CONTROLS = Object.freeze([
  'identity',
  'signing_key_custody',
  'source_and_link',
  'privacy_disclosures',
  'build_policy',
  'update_and_grace',
  'coexistence',
  'rollout_and_abort',
  'compromise_and_revocation',
  'recovery',
]);
/** Evidence kinds that are self-produced signals, never receipts. */
export const NON_RECEIPT_EVIDENCE_KINDS = Object.freeze([
  'architecture_table',
  'documentation',
  'doc_mention',
  'local_build',
  'local_green',
  'ci_green',
  'test_pass',
  'self_attested',
  'placeholder',
  'distribution_metadata',
  'device_signal',
]);

const SIGNED_FIELDS = Object.freeze([
  'kind', 'artifact_ref', 'artifact_digest', 'issuer', 'source', 'issued_at', 'expires_at', 'evidence_ref', 'scope',
]);
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const DIGEST = /^sha256:[0-9a-f]{64}$/;

function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/** The exact bytes a receipt source signs. */
export function receiptPayload(receipt) {
  const payload = {};
  for (const field of SIGNED_FIELDS) payload[field] = receipt?.[field] ?? null;
  return Buffer.from(canonical(payload), 'utf8');
}

/** An evidence reference that points at repository prose, a local path or a build log is not a receipt. */
export function isSelfProducedEvidence(receipt) {
  const kind = String(receipt?.evidence_kind ?? '').toLowerCase();
  if (NON_RECEIPT_EVIDENCE_KINDS.includes(kind)) return true;
  const ref = String(receipt?.evidence_ref ?? '').trim();
  if (!ref) return true;
  if (/^(?:file|local|ci|build|test):/i.test(ref)) return true;
  if (/(?:^|\/)docs\/architecture\//i.test(ref)) return true;
  if (/\.(?:md|mdx|txt|log)(?:#.*)?$/i.test(ref)) return true;
  if (/^(?:\.{0,2}\/|[A-Za-z]:\\)/.test(ref)) return true;
  return false;
}

/** Validate a receipt-source configuration; returns { sources: Map, problems: string[] }. */
export function parseSources(doc) {
  const problems = [];
  const sources = new Map();
  const list = Array.isArray(doc?.sources) ? doc.sources : null;
  if (!list) return { sources, problems: ['receipt source config has no sources array'] };
  for (const [i, s] of list.entries()) {
    if (typeof s?.id !== 'string' || !s.id) { problems.push(`source ${i}: id missing`); continue; }
    if (!Array.isArray(s.kinds) || s.kinds.length === 0) { problems.push(`source ${s.id}: kinds missing`); continue; }
    try {
      const key = createPublicKey(String(s.public_key_pem ?? ''));
      if (key.asymmetricKeyType !== 'ed25519') { problems.push(`source ${s.id}: key must be ed25519`); continue; }
      if (sources.has(s.id)) { problems.push(`source ${s.id}: duplicate id`); continue; }
      sources.set(s.id, { id: s.id, kinds: s.kinds.map(String), key });
    } catch {
      problems.push(`source ${s.id}: public_key_pem is not a valid public key`);
    }
  }
  return { sources, problems };
}

/** Verify one receipt; returns null when valid or a reason code. */
export function verifyReceipt(receipt, { kind, artifactRef, artifactDigest, sources, now }) {
  if (!receipt || typeof receipt !== 'object') return 'MISSING';
  if (receipt.kind !== kind) return 'KIND_MISMATCH';
  if (isSelfProducedEvidence(receipt)) return 'NOT_A_RECEIPT';
  if (!sources || sources.size === 0) return 'RECEIPT_SOURCE_UNCONFIGURED';
  const source = sources.get(receipt.source);
  if (!source) return 'UNKNOWN_SOURCE';
  if (!source.kinds.includes(kind)) return 'SOURCE_NOT_AUTHORIZED_FOR_KIND';
  if (receipt.artifact_ref !== artifactRef) return 'ARTIFACT_MISMATCH';
  if (!DIGEST.test(String(receipt.artifact_digest ?? '')) || receipt.artifact_digest !== artifactDigest) {
    return 'ARTIFACT_DIGEST_MISMATCH';
  }
  if (!ISO_INSTANT.test(String(receipt.issued_at ?? ''))) return 'ISSUED_AT_INVALID';
  if (Date.parse(receipt.issued_at) > now) return 'ISSUED_IN_FUTURE';
  if (receipt.expires_at != null) {
    if (!ISO_INSTANT.test(String(receipt.expires_at))) return 'EXPIRES_AT_INVALID';
    if (Date.parse(receipt.expires_at) <= now) return 'EXPIRED';
  }
  let signature;
  try {
    signature = Buffer.from(String(receipt.signature ?? ''), 'base64');
  } catch {
    return 'BAD_SIGNATURE';
  }
  if (signature.length !== 64) return 'BAD_SIGNATURE';
  let ok = false;
  try {
    ok = verify(null, receiptPayload(receipt), source.key, signature);
  } catch {
    ok = false;
  }
  return ok ? null : 'BAD_SIGNATURE';
}

export function parseChannel(text) {
  if (text == null) return null;
  const parts = String(text).split(':');
  if (parts.length !== 3 || parts.some((p) => !/^[A-Za-z0-9._-]+$/.test(p))) return { invalid: true, text: String(text) };
  return { platform: parts[0].toLowerCase(), market: parts[1].toUpperCase(), channel: parts[2].toLowerCase() };
}

/**
 * Pure verdict. receiptsDoc = { artifact_ref, artifact_digest, receipts: {kind: receipt}, channel_approvals: [receipt] }.
 * sourcesDoc = null when no source is configured.
 */
export function evaluateLabel({ artifactRef, label, receiptsDoc, sourcesDoc, channel, now = Date.now() }) {
  const verdict = {
    artifact_ref: artifactRef ?? null,
    label: label ?? null,
    channel: channel ?? null,
    allowed: false,
    missing_receipts: [],
    refusals: [],
    channel_refusals: [],
    problems: [],
  };
  if (typeof artifactRef !== 'string' || !artifactRef.trim()) {
    verdict.problems.push('ARTIFACT_REF_MISSING');
    return verdict;
  }
  if (!RELEASE_LABEL_CLAIMS.includes(label)) {
    verdict.problems.push(`UNKNOWN_LABEL:${label}`);
    return verdict;
  }
  const parsedChannel = parseChannel(channel);
  if (parsedChannel?.invalid || (parsedChannel && !CHANNEL_PLATFORMS.includes(parsedChannel.platform))) {
    verdict.problems.push(`CHANNEL_INVALID:${channel}`);
    return verdict;
  }
  if (label === 'LOCAL_GREEN' && !parsedChannel) {
    verdict.allowed = true;
    return verdict;
  }
  const { sources, problems: sourceProblems } = sourcesDoc ? parseSources(sourcesDoc) : { sources: new Map(), problems: [] };
  verdict.problems.push(...sourceProblems);
  if (!sourcesDoc || sources.size === 0) verdict.problems.push('RECEIPT_SOURCE_UNCONFIGURED');

  const doc = receiptsDoc && typeof receiptsDoc === 'object' ? receiptsDoc : {};
  if (doc.artifact_ref !== undefined && doc.artifact_ref !== artifactRef) verdict.problems.push('RECEIPTS_FOR_OTHER_ARTIFACT');
  const artifactDigest = doc.artifact_digest;
  const receipts = doc.receipts && typeof doc.receipts === 'object' ? doc.receipts : {};
  const ctx = { artifactRef, artifactDigest, sources, now };

  for (const kind of RELEASE_REQUIRED_RECEIPTS) {
    const reason = Object.hasOwn(receipts, kind) ? verifyReceipt(receipts[kind], { ...ctx, kind }) : 'MISSING';
    if (reason) {
      verdict.missing_receipts.push(kind);
      verdict.refusals.push({ receipt: kind, reason });
    }
  }

  if (parsedChannel) {
    const approvals = Array.isArray(doc.channel_approvals) ? doc.channel_approvals : [];
    const match = approvals.filter(
      (a) =>
        a?.scope?.platform === parsedChannel.platform &&
        String(a?.scope?.market ?? '').toUpperCase() === parsedChannel.market &&
        String(a?.scope?.channel ?? '').toLowerCase() === parsedChannel.channel,
    );
    if (match.length === 0) {
      verdict.channel_refusals.push({ reason: 'PROFILE_APPROVAL_MISSING' });
    } else if (match.length > 1) {
      verdict.channel_refusals.push({ reason: 'PROFILE_APPROVAL_AMBIGUOUS' });
    } else {
      const approval = match[0];
      const reason = verifyReceipt(approval, { ...ctx, kind: 'profile_approval' });
      if (reason) verdict.channel_refusals.push({ reason });
      if (typeof approval.scope?.profile_id !== 'string' || !approval.scope.profile_id) {
        verdict.channel_refusals.push({ reason: 'PROFILE_ID_MISSING' });
      }
      const controls = Array.isArray(approval.scope?.controls) ? approval.scope.controls : [];
      const missingControls = CHANNEL_APPROVAL_CONTROLS.filter((c) => !controls.includes(c));
      if (missingControls.length) verdict.channel_refusals.push({ reason: 'PROFILE_CONTROLS_MISSING', controls: missingControls });
    }
  }

  if (!GUARDED_LABELS.includes(label)) {
    // LOCAL_GREEN on a named channel: only the verified channel approval counts.
    verdict.missing_receipts = [];
    verdict.refusals = [];
  }
  verdict.allowed =
    verdict.problems.length === 0 &&
    verdict.channel_refusals.length === 0 &&
    verdict.missing_receipts.length === 0;
  return verdict;
}

function readJsonFile(path, what) {
  if (!existsSync(path)) throw new Error(`${what} file not found: ${path}`);
  if (lstatSync(path).isSymbolicLink()) throw new Error(`${what} file must not be a symlink: ${path}`);
  return JSON.parse(readFileSync(path, 'utf8'));
}

function argValue(argv, flag) {
  const i = argv.indexOf(flag);
  return i >= 0 ? argv[i + 1] : undefined;
}

export function main(argv = process.argv.slice(2), env = process.env, out = console) {
  const artifactRef = argValue(argv, '--artifact');
  const label = argValue(argv, '--label');
  const receiptsPath = argValue(argv, '--receipts');
  const sourcesPath = argValue(argv, '--sources') ?? env.BP_RELEASE_RECEIPT_SOURCES ?? null;
  const channel = argValue(argv, '--channel') ?? null;
  const nowText = argValue(argv, '--now');
  if (!artifactRef || !label || !receiptsPath) {
    out.error('usage: check-release-label.mjs --artifact <ref> --label <LABEL> --receipts <file> [--sources <file>] [--channel p:m:c] [--now ISO]');
    return 2;
  }
  let now = Date.now();
  if (nowText !== undefined) {
    if (!ISO_INSTANT.test(nowText)) { out.error('--now must be an ISO instant with offset'); return 2; }
    now = Date.parse(nowText);
  }
  let receiptsDoc;
  let sourcesDoc = null;
  try {
    receiptsDoc = readJsonFile(receiptsPath, 'receipts');
    if (sourcesPath) sourcesDoc = readJsonFile(sourcesPath, 'receipt sources');
  } catch (error) {
    out.error(`FAIL: ${error.message}`);
    return 2;
  }
  const verdict = evaluateLabel({ artifactRef, label, receiptsDoc, sourcesDoc, channel, now });
  out.log(JSON.stringify(verdict, null, 2));
  if (!verdict.allowed) {
    out.error(`REFUSED: label ${label} for ${artifactRef}` +
      (verdict.missing_receipts.length ? `; missing receipts: ${verdict.missing_receipts.join(', ')}` : '') +
      (verdict.channel_refusals.length ? `; channel: ${verdict.channel_refusals.map((r) => r.reason).join(', ')}` : '') +
      (verdict.problems.length ? `; ${verdict.problems.join(', ')}` : ''));
    return 1;
  }
  return 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main());
}
