#!/usr/bin/env node
// Spec clause: INV-VERIFY-215. The V1 completion record in
// docs/architecture/PREFLIGHT_CHECKLIST.md completes that checklist for the
// FIRST_SCHOOL_PORTAL_V1 profile: it binds the 58 checklist rows to the
// evidence inventory, the dated row record and the per-row closure
// classification, records the V1 first-school facts, and names what closes
// the item afterward. This script enforces that the binding still holds:
//
//   1. the classification's row ids, in order, equal the checklist's
//      checkbox ids, and each cited line number is a checkbox line;
//   2. every classification row carries exactly one known class, its 12-08
//      status equals the dated record's status for that row, and the
//      totals line equals the per-row class counts;
//   3. the inventory header totals equal the dated record's counts, and the
//      record's own totals lines equal both;
//   4. every repository path a classification row or the record cites
//      resolves at the checked head (exact path, or a unique basename);
//   5. the V1 first-school fact anchors hold: the bound step-up migration
//      (f915743738) exists and is an ancestor, the BP-SAAS-ACTIVATE-001
//      catalogue ids are in the release-authority registry, the activation
//      snapshot-column spec asserts subscription_status 'active', the
//      agreement-offer billing period exists, and the profile enables
//      BP-SAAS-ACTIVATE-001 in list A with BP-SAAS-TRIAL-001 disabled in
//      list C (the withdrawn trial path);
//   6. the record names a binding head that exists and is an ancestor of
//      HEAD, and the rehearsal gate (stack P, after the frozen commit) is
//      recorded.
//
// The record grants no release, activation, convergence or live approval,
// and no checklist row is marked done by it. Report-only like
// docs/release/preflight_totals.py, but fail-closed at gate [41].
//
// Usage: node scripts/check-v1-preflight-completion.mjs [--root DIR]

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const CHECKLIST_PATH = 'docs/architecture/PREFLIGHT_CHECKLIST.md';
export const INVENTORY_PATH = 'docs/release/V1_PREFLIGHT_EVIDENCE.md';
export const ROWS_JSON_PATH = 'docs/evidence/preflight-v1-rows-20261208.json';
export const CLASSIFICATION_PATH =
  'docs/evidence/preflight-v1-classification-20261217.md';
export const PROFILE_PATH =
  'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md';
export const GUARD_PATH = 'scripts/check-v1-preflight-completion.mjs';
export const REGISTRY_PATH =
  'backend/src/release-authority/release-authority-execution-registry.helper.ts';
export const ENTITLEMENT_SPEC_PATH =
  'backend/src/tenancy-lifecycle/first-school-entitlement.spec.ts';
export const OFFER_DTO_PATH = 'backend/src/tenancy-lifecycle/dto/commercial-offer.dto.ts';
export const STEP_UP_MIGRATION =
  'supabase/migrations/20261215140000_control_plane_pending_elevations_amendment7.sql';
export const STEP_UP_COMMIT = 'f915743738';
export const RECORD_HEADING = '## V1 completion record';
export const MEASUREMENT_HEAD = '388f37fcea';

export const CLASSES = [
  'PROVEN-LOCALLY',
  'PROVABLE-LOCALLY-NOW',
  'NEEDS-REAL-HOST',
  'OWNER-ONLY',
];
const ROW_STATUSES = ['MET', 'PARTIAL', 'NOT MET', 'NOT APPLICABLE'];
const PATH_EXTENSIONS = [
  '.md', '.json', '.ts', '.tsx', '.mjs', '.cjs', '.py', '.sh', '.sql',
  '.yml', '.yaml', '.csv',
];
const INDEX_SKIP_DIRS = new Set([
  'node_modules', '.git', 'dist', '.vercel', 'coverage', '.turbo',
]);
// Substrings the completion record must carry; the guard fails when the
// record silently drops one of them.
export const RECORD_REQUIRED_REFS = [
  INVENTORY_PATH, ROWS_JSON_PATH, CLASSIFICATION_PATH, GUARD_PATH,
  'INV-VERIFY-215', 'stack P', 'frozen commit', MEASUREMENT_HEAD,
  'BP-SAAS-ACTIVATE-001', 'platform.tenant.subscription_activate',
  'platform.tenant.activation_offers_read', 'subscription_status',
  'BP-SAAS-TRIAL-001', 'WITHDRAWN', STEP_UP_COMMIT, STEP_UP_MIGRATION,
  'commercial-offer.dto.ts', 'G7.6', 'G3.7', 'G3.8', 'G7.1', 'G7.5', 'G7.7',
];

/** The checklist's checkbox rows, in source order: {id, line}. */
export function parseChecklist(text) {
  const rows = [];
  let gate = null;
  let ordinal = 0;
  text.split('\n').forEach((line, index) => {
    const gateMatch = /^## Gate (\d+) /.exec(line);
    if (gateMatch) {
      gate = gateMatch[1];
      ordinal = 0;
    }
    if (line.startsWith('- [ ] ')) {
      if (gate === null) throw new Error('checklist: checkbox without a gate');
      ordinal += 1;
      rows.push({ id: `G${gate}.${ordinal}`, line: index + 1 });
    }
  });
  return rows;
}

/** The classification's row table: [{id, line, status, cls}] in table order. */
export function parseClassificationRows(text) {
  const rows = [];
  for (const line of text.split('\n')) {
    if (!line.startsWith('| G')) continue;
    const cells = line.split('|').map((cell) => cell.trim());
    // cells[0] is empty; 1=id 2=line 3=short 4=12-08 status 5=class.
    if (cells.length < 8) continue;
    rows.push({
      id: cells[1],
      line: Number.parseInt(cells[2], 10),
      status: cells[4],
      cls: cells[5],
    });
  }
  return rows;
}

/** "PROVEN-LOCALLY n | ... | total n" -> {counts, total} or null. */
export function parseClassTotals(text) {
  const match = /^PROVEN-LOCALLY (\d+) \| PROVABLE-LOCALLY-NOW (\d+) \| NEEDS-REAL-HOST (\d+) \| OWNER-ONLY (\d+) \| total (\d+)$/m.exec(text);
  if (!match) return null;
  return {
    counts: {
      'PROVEN-LOCALLY': Number(match[1]),
      'PROVABLE-LOCALLY-NOW': Number(match[2]),
      'NEEDS-REAL-HOST': Number(match[3]),
      'OWNER-ONLY': Number(match[4]),
    },
    total: Number(match[5]),
  };
}

/** "<n> rows: MET n, PARTIAL n, NOT MET n, NOT APPLICABLE n." -> counts. */
export function parseInventoryTotals(text) {
  const match = /^(\d+) rows: MET (\d+), PARTIAL (\d+), NOT MET (\d+), NOT APPLICABLE (\d+)\./m.exec(text);
  if (!match) return null;
  return {
    total: Number(match[1]),
    counts: {
      MET: Number(match[2]),
      PARTIAL: Number(match[3]),
      'NOT MET': Number(match[4]),
      'NOT APPLICABLE': Number(match[5]),
    },
  };
}

/** The record section: RECORD_HEADING up to the next "## " heading or EOF. */
export function splitRecordSection(text) {
  const lines = text.split('\n');
  const start = lines.findIndex((line) => line.startsWith(RECORD_HEADING));
  if (start === -1) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (lines[i].startsWith('## ')) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join('\n');
}

/** The row ids named in the classification's "## Not done here" section. */
export function parseNotDoneIds(text) {
  const start = text.indexOf('## Not done here');
  if (start === -1) return [];
  const section = text.slice(start);
  return [...new Set(section.match(/\bG\d+\.\d+\b/g) || [])];
}

/** Path-shaped backtick tokens across the given texts. */
export function collectPathTokens(texts) {
  const tokens = new Set();
  for (const text of texts) {
    for (const token of text.match(/`([^`]+)`/g) || []) {
      const inner = token.slice(1, -1);
      for (const word of inner.split(/\s+/)) {
        const base = word.split(':')[0];
        if (!base || base.startsWith('-')) continue;
        if (!PATH_EXTENSIONS.some((ext) => base.endsWith(ext))) continue;
        tokens.add(base);
      }
    }
  }
  return [...tokens].sort();
}

/** Every file under root outside the skipped dirs, as relative posix paths. */
export function indexRepoFiles(root) {
  const files = [];
  const walk = (dir, prefix) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (INDEX_SKIP_DIRS.has(entry.name)) continue;
        walk(path.join(dir, entry.name), prefix ? `${prefix}/${entry.name}` : entry.name);
      } else if (entry.isFile()) {
        files.push(prefix ? `${prefix}/${entry.name}` : entry.name);
      }
    }
  };
  walk(root, '');
  return files;
}

/**
 * The full validation. ctx carries the record texts, the anchor texts and
 * the resolvers (pathExists, basenameHits, commitExists, isAncestor) so the
 * mutation tests can override any single fact without a clone.
 */
export function validate(ctx) {
  const failures = [];
  const stats = { rows: 0, citedPaths: 0, anchors: 0 };
  const fail = (message) => failures.push(message);

  const checklistRows = parseChecklist(ctx.checklistText);
  const classificationRows = parseClassificationRows(ctx.classificationText);
  const jsonRows = ctx.rowsJson.rows || [];
  const jsonCounts = ctx.rowsJson.counts || {};

  // 1. Row-set agreement: classification vs checklist vs dated record.
  const checklistIds = checklistRows.map((row) => row.id);
  const classificationIds = classificationRows.map((row) => row.id);
  if (classificationIds.length !== checklistIds.length) {
    fail(`classification has ${classificationIds.length} rows but the checklist has ${checklistIds.length}`);
  }
  checklistRows.forEach((checklistRow, index) => {
    const row = classificationRows[index];
    if (!row) return;
    if (row.id !== checklistRow.id) {
      fail(`classification row ${index + 1} is ${row.id} but checklist row ${index + 1} is ${checklistRow.id}`);
      return;
    }
    if (!Number.isInteger(row.line) || row.line !== checklistRow.line) {
      fail(`classification cites line ${row.line} for ${row.id} but the checklist checkbox is at line ${checklistRow.line}`);
    }
    const jsonRow = jsonRows.find((candidate) => candidate.id === row.id);
    if (jsonRow && jsonRow.checklist_line !== undefined && jsonRow.checklist_line !== row.line) {
      fail(`${row.id}: classification line ${row.line} differs from the dated record's checklist_line ${jsonRow.checklist_line}`);
    }
  });
  stats.rows = checklistRows.length;

  // 2. Classes, statuses and totals.
  const classCounts = Object.fromEntries(CLASSES.map((cls) => [cls, 0]));
  const statusCounts = Object.fromEntries(ROW_STATUSES.map((s) => [s, 0]));
  for (const row of classificationRows) {
    if (!CLASSES.includes(row.cls)) {
      fail(`${row.id}: unknown class "${row.cls}"`);
    } else {
      classCounts[row.cls] += 1;
    }
    if (!ROW_STATUSES.includes(row.status)) {
      fail(`${row.id}: unknown 12-08 status "${row.status}"`);
    } else {
      statusCounts[row.status] += 1;
    }
    const jsonRow = jsonRows.find((candidate) => candidate.id === row.id);
    if (jsonRow && jsonRow.status !== row.status) {
      fail(`${row.id}: classification 12-08 status "${row.status}" differs from the dated record's "${jsonRow.status}"`);
    }
  }
  for (const [status, count] of Object.entries(statusCounts)) {
    if (jsonCounts[status] !== undefined && jsonCounts[status] !== count) {
      fail(`row statuses: ${count} ${status} in the classification but ${jsonCounts[status]} in the dated record`);
    }
  }
  const declared = parseClassTotals(ctx.classificationText);
  if (!declared) {
    fail('classification: no "PROVEN-LOCALLY n | ... | total n" totals line found');
  } else {
    for (const cls of CLASSES) {
      if (declared.counts[cls] !== classCounts[cls]) {
        fail(`classification totals: ${cls} declared ${declared.counts[cls]} but ${classCounts[cls]} rows carry it`);
      }
    }
    if (declared.total !== classificationRows.length) {
      fail(`classification totals: total declared ${declared.total} but ${classificationRows.length} rows are listed`);
    }
  }

  // 3. Inventory header and the record's totals lines.
  const inventory = parseInventoryTotals(ctx.inventoryText);
  if (!inventory) {
    fail(`inventory: no "<n> rows: MET n, PARTIAL n, NOT MET n, NOT APPLICABLE n." totals line found in ${INVENTORY_PATH}`);
  } else {
    for (const [status, count] of Object.entries(inventory.counts)) {
      if (jsonCounts[status] !== count) {
        fail(`inventory header: ${count} ${status} but the dated record says ${jsonCounts[status]}`);
      }
    }
    const sum = Object.values(inventory.counts).reduce((a, b) => a + b, 0);
    if (inventory.total !== sum) {
      fail(`inventory header: total ${inventory.total} but its statuses sum to ${sum}`);
    }
    if (inventory.total !== stats.rows) {
      fail(`inventory header: total ${inventory.total} but the checklist has ${stats.rows} rows`);
    }
  }

  // 4. The completion record.
  const record = ctx.recordText;
  if (!record) {
    fail(`${CHECKLIST_PATH} carries no "${RECORD_HEADING}" section`);
  } else {
    for (const ref of RECORD_REQUIRED_REFS) {
      if (!record.includes(ref)) fail(`completion record: missing required reference "${ref}"`);
    }
    const recordInventory = parseInventoryTotals(record);
    if (!recordInventory) {
      fail('completion record: no "<n> rows: MET n, ..." status totals line found');
    } else {
      for (const [status, count] of Object.entries(recordInventory.counts)) {
        if (jsonCounts[status] !== count) {
          fail(`completion record: ${count} ${status} but the dated record says ${jsonCounts[status]}`);
        }
      }
    }
    const recordClasses = parseClassTotals(record);
    if (!recordClasses) {
      fail('completion record: no "PROVEN-LOCALLY n | ... | total n" class totals line found');
    } else {
      for (const cls of CLASSES) {
        if (recordClasses.counts[cls] !== classCounts[cls]) {
          fail(`completion record: ${cls} declared ${recordClasses.counts[cls]} but the classification carries ${classCounts[cls]}`);
        }
      }
      if (recordClasses.total !== stats.rows) {
        fail(`completion record: class total ${recordClasses.total} but the checklist has ${stats.rows} rows`);
      }
    }
    const headMatch = /at dev `([0-9a-f]{7,40})`/.exec(record);
    if (!headMatch) {
      fail('completion record: no binding head (expected "at dev `<sha>`")');
    } else if (!ctx.commitExists(headMatch[1])) {
      fail(`completion record: binding head ${headMatch[1]} is not a commit`);
    } else if (!ctx.isAncestor(headMatch[1])) {
      fail(`completion record: binding head ${headMatch[1]} is not an ancestor of HEAD`);
    }
  }

  // 5. Cited paths resolve at the checked head.
  const cited = collectPathTokens([ctx.classificationText, record || '']);
  for (const token of cited) {
    if (token.includes('/')) {
      if (!ctx.pathExists(token)) fail(`cited path does not exist: ${token}`);
      else stats.citedPaths += 1;
    } else {
      const hits = ctx.basenameHits(token);
      if (hits.length === 0) fail(`cited basename resolves to nothing: ${token}`);
      else if (hits.length > 1) fail(`cited basename is ambiguous: ${token} -> ${hits.join(', ')}`);
      else stats.citedPaths += 1;
    }
  }
  for (const id of parseNotDoneIds(ctx.classificationText)) {
    if (!checklistIds.includes(id)) fail(`"Not done here" cites ${id}, which is not a checklist row`);
  }

  // 6. V1 first-school fact anchors.
  const anchor = (label, ok) => {
    if (ok) stats.anchors += 1;
    else fail(`fact anchor: ${label}`);
  };
  anchor(`step-up migration file ${STEP_UP_MIGRATION} (commit ${STEP_UP_COMMIT}) exists`, ctx.migrationExists);
  anchor(`step-up commit ${STEP_UP_COMMIT} is an ancestor of HEAD`, ctx.stepUpAncestor);
  anchor(
    'platform.tenant.subscription_activate is catalogued in the release-authority registry',
    ctx.registryText.includes('platform.tenant.subscription_activate'),
  );
  anchor(
    'platform.tenant.activation_offers_read is catalogued in the release-authority registry',
    ctx.registryText.includes('platform.tenant.activation_offers_read'),
  );
  anchor(
    'first-school-entitlement.spec.ts asserts subscription_status active',
    ctx.entitlementSpecText.includes('subscription_status') && ctx.entitlementSpecText.includes("'active'"),
  );
  anchor(
    "commercial-offer.dto.ts admits the 'agreement' billing period",
    ctx.offerDtoText.includes("'agreement'"),
  );
  const listA = ctx.profileText.split('### A.')[1] || '';
  const listAEnd = listA.indexOf('### B.');
  const listASection = listAEnd === -1 ? listA : listA.slice(0, listAEnd);
  const listC = ctx.profileText.split('### C.')[1] || '';
  anchor('BP-SAAS-ACTIVATE-001 is enabled in profile list A', listASection.includes('BP-SAAS-ACTIVATE-001'));
  anchor('BP-SAAS-TRIAL-001 is disabled in profile list C (trial withdrawn)', listC.includes('BP-SAAS-TRIAL-001'));

  return { failures, stats };
}

export function buildContext(root) {
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
  const files = indexRepoFiles(root);
  const byBase = new Map();
  for (const file of files) {
    const base = path.basename(file);
    if (!byBase.has(base)) byBase.set(base, []);
    byBase.get(base).push(file);
  }
  const git = (args) => spawnSync('git', args, { cwd: root, encoding: 'utf8' }).status === 0;
  const rowsJson = JSON.parse(read(ROWS_JSON_PATH));
  return {
    checklistText: read(CHECKLIST_PATH),
    inventoryText: read(INVENTORY_PATH),
    rowsJson,
    classificationText: read(CLASSIFICATION_PATH),
    profileText: read(PROFILE_PATH),
    recordText: splitRecordSection(read(CHECKLIST_PATH)),
    registryText: read(REGISTRY_PATH),
    entitlementSpecText: read(ENTITLEMENT_SPEC_PATH),
    offerDtoText: read(OFFER_DTO_PATH),
    migrationExists: fs.existsSync(path.join(root, STEP_UP_MIGRATION)),
    stepUpAncestor: git(['merge-base', '--is-ancestor', STEP_UP_COMMIT, 'HEAD']),
    pathExists: (rel) => fs.existsSync(path.join(root, rel)),
    basenameHits: (base) => byBase.get(base) || [],
    commitExists: (sha) => git(['cat-file', '-e', `${sha}^{commit}`]),
    isAncestor: (sha) => git(['merge-base', '--is-ancestor', sha, 'HEAD']),
  };
}

function main() {
  const argv = process.argv.slice(2);
  let root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  const rootFlag = argv.indexOf('--root');
  if (rootFlag !== -1 && argv[rootFlag + 1]) root = path.resolve(argv[rootFlag + 1]);
  const ctx = buildContext(root);
  const { failures, stats } = validate(ctx);
  if (failures.length > 0) {
    for (const message of failures) console.log(`FAIL: ${message}`);
    process.exitCode = 1;
    return;
  }
  console.log(
    `PASS: checklist, classification, inventory, dated record and the V1 completion record agree; ` +
    `${stats.rows} row bindings, ${stats.citedPaths} cited paths and ${stats.anchors} fact anchors verified`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
