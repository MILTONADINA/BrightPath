#!/usr/bin/env node
/**
 * verify-session-custody-claims.mjs - INV-SEC-022 custody-claim verifier
 * (feature 34 FR-001 / US-34.1). Pure Node: no network, no secrets, no env.
 *
 * A trace, receipt, profile row or generated artifact may state that a native
 * credential-custody design (for example refresh-only storage) is PROPOSED or
 * ACCEPTED. This script mirrors the verdict rules of
 * backend/src/common/session-custody/custody-claim.helper.ts exactly:
 *
 *   - status omitted (undefined / null / '')  -> no_claim (passes, never accepted)
 *   - status 'PROPOSED'                       -> proposal (passes)
 *   - any other status except 'ACCEPTED'      -> rejected, unknown_status
 *   - status 'ACCEPTED'                       -> accepted only when INV-SEC-022
 *     has LANDED in PLATFORM_INVARIANTS_SPEC.md AND the claim cites an accepted
 *     threat-model decision AND an accepted ADR; otherwise rejected,
 *     missing_evidence with [clause_absent, threat_model_absent, adr_absent].
 *
 * Claim sources:
 *   1. docs/architecture/native-release-profile-approval.json, the record the
 *      native release gate (scripts/check-native-release-approval.sh) reads.
 *      Its documented vocabulary is lower-case: session_custody_adr_status
 *      "accepted" / "proposed" map to ACCEPTED / PROPOSED; any other present
 *      value is passed through verbatim and fails closed as unknown_status.
 *      Cited evidence: session_custody_adr and session_custody_threat_model.
 *   2. Every --claims <file> argument: a JSON object
 *      { "custody_claims": [ { "source", "design", "status", "evidence_ids" } ] }
 *      using the helper vocabulary verbatim.
 *
 * Evidence registry (gathered from the repository, never from the claim):
 *   - landed clauses: "### INV-<FAMILY>-NNN" headings in
 *     docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md
 *   - accepted ADRs: docs/architecture/ADR/ADR-NNN-*.md whose first Status
 *     value begins with "Accepted"
 *   - accepted threat-model decisions: docs/security/threat-models/TM-*.md
 *     whose first Status value begins with "Accepted" (none exist today, so
 *     every ACCEPTED claim fails until the owner decision lands)
 *
 * FR-003 (credential channels) is verified in the same run; see the FR-003
 * section below.
 *
 * Exit 0: every claim passes and the channel policy holds. Exit 1: a claim is
 * rejected, a channel violation exists or an input is unreadable (fail
 * closed). Usage:
 *   node scripts/verify-session-custody-claims.mjs [--root DIR] [--claims FILE]... [--admission FILE]... [--json]
 */
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadCredentialAuthorityHelper } from './session-custody-ts-helper.mjs';

export const CUSTODY_CLAUSE_ID = 'INV-SEC-022';
export const CUSTODY_REJECTION_COPY =
  'Custody claim rejected: no accepted INV-SEC-022 evidence. Mark it PROPOSED or attach the ADR.';

export const APPROVAL_RECORD = 'docs/architecture/native-release-profile-approval.json';
const INVARIANTS = 'docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md';
const ADR_DIR = 'docs/architecture/ADR';
const THREAT_MODEL_DIR = 'docs/security/threat-models';

/** Mirror of evaluateCustodyClaim (custody-claim.helper.ts). */
export function evaluateCustodyClaim(claim, registry) {
  const { source, design } = claim;
  const status = claim.status;
  if (status === undefined || status === null || status === '') {
    return { kind: 'no_claim', source };
  }
  if (status === 'PROPOSED') return { kind: 'proposal', source, design };
  if (status !== 'ACCEPTED') {
    return { kind: 'rejected', source, design, reason: 'unknown_status', missing: [] };
  }
  const cited = new Set(claim.evidenceIds ?? []);
  const missing = [];
  if (!registry.landedClauseIds.includes(CUSTODY_CLAUSE_ID)) missing.push('clause_absent');
  if (!registry.acceptedThreatModelIds.some((id) => cited.has(id))) {
    missing.push('threat_model_absent');
  }
  if (!registry.acceptedAdrIds.some((id) => cited.has(id))) missing.push('adr_absent');
  if (missing.length > 0) {
    return { kind: 'rejected', source, design, reason: 'missing_evidence', missing };
  }
  return { kind: 'accepted', source, design, evidenceIds: [...cited].sort() };
}

/** Mirror of verifyCustodyTrace (custody-claim.helper.ts). */
export function verifyCustodyTrace(claims, registry) {
  const verdicts = claims.map((claim) => evaluateCustodyClaim(claim, registry));
  const rejected = verdicts.filter((v) => v.kind === 'rejected');
  return {
    ok: rejected.length === 0,
    custodyAccepted: rejected.length === 0 && verdicts.some((v) => v.kind === 'accepted'),
    verdicts,
    rejected,
  };
}

function readRegular(root, rel) {
  const abs = path.join(root, rel);
  const st = lstatSync(abs);
  if (st.isSymbolicLink() || !st.isFile()) {
    throw new Error(`CUSTODY_INPUT_UNREADABLE ${rel}: must be a regular file, not a symlink`);
  }
  return readFileSync(abs, 'utf8');
}

/** First Status value of an ADR / decision document ("- **Status:** X", "Status: X", "## Status\nX"). */
export function firstStatus(text) {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const plain = lines[i].replace(/\*\*/g, '').replace(/^[\s>*-]+/, '');
    const inline = plain.match(/^Status\s*:\s*(\S.*)$/i);
    if (inline) return inline[1].trim();
    if (/^#{1,6}\s+Status\s*$/i.test(lines[i])) {
      const next = lines.slice(i + 1).find((l) => l.trim().length > 0);
      return next ? next.replace(/\*\*/g, '').replace(/^[\s>*-]+/, '').trim() : '';
    }
  }
  return '';
}

const isAccepted = (status) => /^Accepted(?:$|[\s;,.:])/.test(status);

// An accepted ADR counts as custody evidence only when it says so: a line
// `Custody-Evidence: INV-SEC-022`. Any other accepted ADR (for example the
// offline-store encryption ADR, which only shares the secure adapter) is not
// session-custody evidence just because it is accepted.
export const CUSTODY_EVIDENCE_MARKER = /^\s*(?:[-*]\s*)?(?:\*\*)?Custody-Evidence:(?:\*\*)?\s*INV-SEC-022\b/m;

function acceptedIds(root, dir, filePattern, idOf, mustDeclare = null) {
  const abs = path.join(root, dir);
  // INV-VERIFY-010: an absent evidence directory used to answer [], so a claim
  // owed an accepted ADR or threat model resolved against no evidence at all
  // instead of failing on the missing tree.
  if (!existsSync(abs)) {
    throw new Error(`CUSTODY_INPUT_UNREADABLE ${dir}: required evidence directory is missing`);
  }
  const ids = [];
  for (const name of readdirSync(abs).sort()) {
    if (!filePattern.test(name)) continue;
    const rel = path.posix.join(dir, name);
    const text = readRegular(root, rel);
    if (!isAccepted(firstStatus(text))) continue;
    if (mustDeclare && !mustDeclare.test(text)) continue;
    ids.push(idOf(name));
  }
  return ids;
}

export function gatherRegistry(root) {
  const spec = readRegular(root, INVARIANTS);
  const landedClauseIds = [...spec.matchAll(/^###\s+(INV-[A-Z]+-[0-9]{3})\b/gm)].map((m) => m[1]);
  return {
    landedClauseIds: [...new Set(landedClauseIds)],
    acceptedAdrIds: acceptedIds(
      root,
      ADR_DIR,
      /^ADR-[0-9]{3}-.+\.md$/,
      (n) => n.slice(0, 7),
      CUSTODY_EVIDENCE_MARKER,
    ),
    acceptedThreatModelIds: acceptedIds(
      root,
      THREAT_MODEL_DIR,
      /^TM-[A-Z0-9-]+\.md$/,
      (n) => n.replace(/\.md$/, ''),
    ),
  };
}

function parseObject(text, rel) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error(`CUSTODY_INPUT_UNREADABLE ${rel}: ${error.message}`);
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error(`CUSTODY_INPUT_UNREADABLE ${rel}: must be a JSON object`);
  }
  return data;
}

const APPROVAL_STATUS = { accepted: 'ACCEPTED', proposed: 'PROPOSED' };
const strings = (values) => values.filter((v) => typeof v === 'string' && v.length > 0);

/** The approval record as one custody claim (absent file: no claims). */
export function approvalRecordClaims(root) {
  if (!existsSync(path.join(root, APPROVAL_RECORD))) return [];
  const data = parseObject(readRegular(root, APPROVAL_RECORD), APPROVAL_RECORD);
  const raw = data.session_custody_adr_status;
  const status =
    raw === undefined || raw === null || raw === ''
      ? raw
      : (APPROVAL_STATUS[raw] ?? String(raw));
  return [
    {
      source: APPROVAL_RECORD,
      design: 'native-session-custody',
      status,
      evidenceIds: strings([data.session_custody_adr, data.session_custody_threat_model]),
    },
  ];
}

export function claimFileClaims(root, rel) {
  const data = parseObject(readRegular(root, rel), rel);
  if (!Array.isArray(data.custody_claims)) {
    throw new Error(`CUSTODY_INPUT_UNREADABLE ${rel}: custody_claims must be an array`);
  }
  return data.custody_claims.map((c, i) => {
    if (c === null || typeof c !== 'object' || Array.isArray(c)) {
      throw new Error(`CUSTODY_INPUT_UNREADABLE ${rel}#${i}: claim must be an object`);
    }
    return {
      source: typeof c.source === 'string' && c.source ? `${rel}#${c.source}` : `${rel}#${i}`,
      design: typeof c.design === 'string' ? c.design : '',
      status: c.status === undefined || c.status === null ? c.status : String(c.status),
      evidenceIds: Array.isArray(c.evidence_ids) ? strings(c.evidence_ids) : [],
    };
  });
}

export function verifyRepository(root, claimFiles = []) {
  const registry = gatherRegistry(root);
  const claims = [...approvalRecordClaims(root), ...claimFiles.flatMap((f) => claimFileClaims(root, f))];
  return { registry, ...verifyCustodyTrace(claims, registry) };
}

function parseArgs(argv) {
  const out = { root: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), claims: [], admissions: [], json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--root' && argv[i + 1]) out.root = path.resolve(argv[++i]);
    else if (arg === '--claims' && argv[i + 1]) out.claims.push(argv[++i]);
    else if (arg === '--admission' && argv[i + 1]) out.admissions.push(argv[++i]);
    else if (arg === '--json') out.json = true;
    else throw new Error(`CUSTODY_USAGE unknown argument ${arg}`);
  }
  return out;
}

export function main(argv) {
  let result;
  let args;
  try {
    args = parseArgs(argv);
    result = verifyRepository(args.root, args.claims);
  } catch (error) {
    console.error(`::error::${error.message}`);
    return 1;
  }
  if (args.json) {
    console.log(JSON.stringify({ ok: result.ok, custodyAccepted: result.custodyAccepted, verdicts: result.verdicts }, null, 2));
  }
  for (const v of result.rejected) {
    const missing = v.missing.length ? ` missing=${v.missing.join(',')}` : '';
    console.error(
      `::error::CUSTODY_CLAIM_REJECTED source=${v.source} design=${v.design} reason=${v.reason}${missing}`,
    );
  }
  if (!result.ok) {
    console.error(CUSTODY_REJECTION_COPY);
    return 1;
  }
  if (!args.json) {
    console.log(
      `Custody claims verified: ${result.verdicts.length} claim(s), custodyAccepted=${result.custodyAccepted}.`,
    );
  }
  return 0;
}

// ------------------------------------------------------------------ FR-003
//
// Credential-channel policy (feature 34 FR-003, ADR-007-A7). The verdict is
// evaluateCredentialChannelPolicy from
// backend/src/common/session-custody/credential-authority.helper.ts, loaded
// through session-custody-ts-helper.mjs (no copied policy logic). Inputs:
//   - custodyAccepted: verifyRepository(...).custodyAccepted above;
//   - nativeReleaseEnabled: the native release approval record (the file
//     scripts/check-native-release-approval.sh reads) has status "approved";
//   - admitted operations: every --admission <file> manifest
//     { "profile_id", "operations": [ { "catalogue_operation_id",
//       "credential_channels": [...], "enabled" } ] }. Each id must exist in
//     backend/operation-catalogue.json. No machine-readable admission of
//     FIRST_SCHOOL_PORTAL_V1 exists in the repository yet, so with no manifest
//     the admitted set is EMPTY: every operation stays disabled (deny by
//     default) and the report says so.

export const OPERATION_CATALOGUE = 'backend/operation-catalogue.json';

/** Native release is enabled only by an approved approval record. */
export function nativeReleaseEnabled(root) {
  if (!existsSync(path.join(root, APPROVAL_RECORD))) return false;
  const data = parseObject(readRegular(root, APPROVAL_RECORD), APPROVAL_RECORD);
  return data.status === 'approved';
}

function catalogueIds(root) {
  const data = parseObject(readRegular(root, OPERATION_CATALOGUE), OPERATION_CATALOGUE);
  if (!Array.isArray(data.operations)) {
    throw new Error(`CUSTODY_INPUT_UNREADABLE ${OPERATION_CATALOGUE}: operations must be an array`);
  }
  return new Set(data.operations.map((o) => o?.id).filter((id) => typeof id === 'string'));
}

/** One admission manifest; malformed input fails closed, a missing channel list is kept empty. */
export function admissionManifest(root, rel) {
  const data = parseObject(readRegular(root, rel), rel);
  if (typeof data.profile_id !== 'string' || data.profile_id.length === 0) {
    throw new Error(`CUSTODY_INPUT_UNREADABLE ${rel}: profile_id must be a non-empty string`);
  }
  if (!Array.isArray(data.operations)) {
    throw new Error(`CUSTODY_INPUT_UNREADABLE ${rel}: operations must be an array`);
  }
  const operations = data.operations.map((o, i) => {
    if (o === null || typeof o !== 'object' || Array.isArray(o) || typeof o.catalogue_operation_id !== 'string') {
      throw new Error(`CUSTODY_INPUT_UNREADABLE ${rel}#${i}: catalogue_operation_id must be a string`);
    }
    return {
      operationId: o.catalogue_operation_id,
      // Missing or non-array channel list = no channel (the helper fails it).
      channels: Array.isArray(o.credential_channels) ? strings(o.credential_channels) : [],
      // Only an explicit true enables; anything else stays disabled.
      enabled: o.enabled === true,
    };
  });
  return { profileId: data.profile_id, operations };
}

export async function verifyChannelPolicy(root, admissionFiles = [], custodyAccepted = false) {
  const helper = await loadCredentialAuthorityHelper();
  const nativeEnabled = nativeReleaseEnabled(root);
  const manifests = admissionFiles.map((f) => admissionManifest(root, f));
  const violations = [];
  const known = manifests.length ? catalogueIds(root) : new Set();
  for (const m of manifests) {
    for (const op of m.operations) {
      if (!known.has(op.operationId)) violations.push({ subject: op.operationId, reason: 'unknown_operation' });
    }
    const verdict = helper.evaluateCredentialChannelPolicy({
      profileId: m.profileId,
      custodyAccepted,
      nativeReleaseEnabled: false,
      operations: m.operations,
    });
    violations.push(...verdict.violations);
  }
  // The native release profile is judged once, independent of any manifest.
  const native = helper.evaluateCredentialChannelPolicy({
    profileId: APPROVAL_RECORD,
    custodyAccepted,
    nativeReleaseEnabled: nativeEnabled,
    operations: [],
  });
  violations.push(...native.violations);
  const portalV1 = manifests.filter((m) => m.profileId === helper.PORTAL_V1_PROFILE_ID);
  return {
    ok: violations.length === 0,
    custodyAccepted,
    nativeReleaseEnabled: nativeEnabled,
    admittedOperations: manifests.reduce((n, m) => n + m.operations.length, 0),
    portalV1ManifestPresent: portalV1.length > 0,
    violations,
  };
}

export async function channelMain(argv, io = console) {
  let result;
  try {
    const args = parseArgs(argv);
    const claims = verifyRepository(args.root, args.claims);
    result = await verifyChannelPolicy(args.root, args.admissions, claims.ok && claims.custodyAccepted);
  } catch (error) {
    io.error(`::error::${error.message}`);
    return 1;
  }
  for (const v of result.violations) {
    io.error(`::error::CREDENTIAL_CHANNEL_VIOLATION subject=${v.subject} reason=${v.reason}`);
  }
  if (!result.portalV1ManifestPresent) {
    io.log(
      'Credential channels: no machine-readable FIRST_SCHOOL_PORTAL_V1 admission manifest; 0 operations admitted (deny by default).',
    );
  }
  if (!result.ok) return 1;
  io.log(
    `Credential channels verified: ${result.admittedOperations} admitted operation(s), nativeReleaseEnabled=${result.nativeReleaseEnabled}, custodyAccepted=${result.custodyAccepted}.`,
  );
  return 0;
}

export async function runAll(argv) {
  const claimsCode = main(argv);
  const channelCode = await channelMain(argv);
  return Math.max(claimsCode, channelCode);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runAll(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
