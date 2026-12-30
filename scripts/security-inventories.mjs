#!/usr/bin/env node
// INV-SEC-230: regenerate or check the egress and cryptography inventories.
//   node scripts/security-inventories.mjs --write   rewrite docs/security/inventories/*.json
//   node scripts/security-inventories.mjs --check   exit 1 when a committed file is stale
// The gate is scripts/security-inventories.test.mjs; this CLI is how an author refreshes the
// committed files after adding a reviewed entry in scripts/lib/security-inventory-scan.mjs.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import {
  CRYPTO_PATH,
  EGRESS_PATH,
  REPO_ROOT,
  buildInventories,
  serialize,
  withoutLines,
} from './lib/security-inventory-scan.mjs';

const mode = process.argv[2];
if (mode !== '--write' && mode !== '--check') {
  console.error('usage: node scripts/security-inventories.mjs --write | --check');
  process.exit(2);
}

const { egress, crypto } = buildInventories();
const docs = [
  [EGRESS_PATH, egress],
  [CRYPTO_PATH, crypto],
];

if (mode === '--write') {
  for (const [path, doc] of docs) {
    mkdirSync(dirname(join(REPO_ROOT, path)), { recursive: true });
    writeFileSync(join(REPO_ROOT, path), serialize(doc));
    console.log(`wrote ${path}`);
  }
  console.log(
    `egress: ${egress.totals.files} files, ${egress.totals.sites} sites, ${egress.totals.unlisted_files} unlisted; ` +
      `crypto: ${crypto.totals.files} files, ${crypto.totals.findings} findings, ${crypto.totals.unreviewed_findings} unreviewed`
  );
} else {
  let stale = 0;
  for (const [path, doc] of docs) {
    let committed;
    try {
      committed = JSON.parse(readFileSync(join(REPO_ROOT, path), 'utf8'));
    } catch {
      committed = null;
    }
    if (!isDeepStrictEqual(withoutLines(committed), withoutLines(doc))) {
      stale += 1;
      console.error(`${path} is stale: run node scripts/security-inventories.mjs --write`);
    }
  }
  if (stale === 0) console.log('security inventories: current');
  process.exit(stale === 0 ? 0 : 1);
}
