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
 * Exit 0: every claim passes. Exit 1: a claim is rejected or an input is
 * unreadable (fail closed). Usage:
 *   node scripts/verify-session-custody-claims.mjs [--root DIR] [--claims FILE]... [--json]
 */
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

function acceptedIds(root, dir, filePattern, idOf) {
  const abs = path.join(root, dir);
  if (!existsSync(abs)) return [];
  const ids = [];
  for (const name of readdirSync(abs).sort()) {
    if (!filePattern.test(name)) continue;
    const rel = path.posix.join(dir, name);
    if (isAccepted(firstStatus(readRegular(root, rel)))) ids.push(idOf(name));
  }
  return ids;
}

export function gatherRegistry(root) {
  const spec = readRegular(root, INVARIANTS);
  const landedClauseIds = [...spec.matchAll(/^###\s+(INV-[A-Z]+-[0-9]{3})\b/gm)].map((m) => m[1]);
  return {
    landedClauseIds: [...new Set(landedClauseIds)],
    acceptedAdrIds: acceptedIds(root, ADR_DIR, /^ADR-[0-9]{3}-.+\.md$/, (n) => n.slice(0, 7)),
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
  const out = { root: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), claims: [], json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--root' && argv[i + 1]) out.root = path.resolve(argv[++i]);
    else if (arg === '--claims' && argv[i + 1]) out.claims.push(argv[++i]);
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

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
