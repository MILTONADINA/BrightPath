#!/usr/bin/env node
// PostToolUse advisor: warns when a backend controller/DTO edit leaves
// backend/openapi.json stale. The CI gate `openapi-freshness`
// (.github/workflows/code-quality-gates.yml) fails PRs that change
// controller/DTO surface without a spec regen — but only at PR time, after the
// work is committed. This surfaces it at edit time instead. Advisory only,
// never blocks. Quiet on success. 30-min cooldown so a multi-edit fix campaign
// gets one reminder, not one per edit.

import { readFileSync, statSync, existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { checkoutPath } from './checkout-path.mjs';

const COOLDOWN_MS = 30 * 60 * 1000;
const stamp = resolve(tmpdir(), 'brightpath-openapi-staleness-stamp');

function main() {
  let input;
  try {
    input = JSON.parse(readFileSync(0).toString('utf8'));
  } catch {
    return; // fail open — advisor must never break the edit loop
  }
  const file = input?.tool_input?.file_path;
  if (!file) return;
  const checkout = checkoutPath(file);
  if (!checkout) return;
  const rel = checkout.relative;
  if (!rel.startsWith('backend/src/')) return;
  if (!/\.(controller|dto)\.ts$/.test(rel)) return;
  if (/\.(spec|test)\.ts$/.test(rel)) return;

  const spec = resolve(checkout.repoRoot, 'backend/openapi.json');
  if (!existsSync(spec)) return;
  let fileM, specM;
  try {
    fileM = statSync(resolve(file)).mtimeMs;
    specM = statSync(spec).mtimeMs;
  } catch {
    return;
  }
  if (fileM <= specM) return; // spec is fresh

  // Cooldown: one reminder per 30 min, not one per edit.
  try {
    if (existsSync(stamp) && Date.now() - statSync(stamp).mtimeMs < COOLDOWN_MS) {
      return;
    }
    writeFileSync(stamp, String(Date.now()));
  } catch {
    /* stamp failures never block the advisory itself */
  }

  console.log(
    `openapi.json is STALE vs ${rel} — regenerate before commit: cd backend && npm run swagger:export (CI gate openapi-freshness will fail the PR otherwise)`,
  );
}

main();
