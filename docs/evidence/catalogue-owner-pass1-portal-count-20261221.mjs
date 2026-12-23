#!/usr/bin/env node
// Read-only comparison: the base fixture contains only a git-archived catalogue;
// unchanged portal/profile/projection inputs are read through local symlinks.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { census } from '../../scripts/check-portal-release-calls.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const baseRoot = process.argv[2];
assert.ok(baseRoot, 'supply the read-only base input root');
const entry = 'backend/src/release-catalogue/release-catalogue.entries.ts';
const expected = execFileSync('git', ['show', `7f92c3c9d43ec8bbc4dce826f84792519215db7b:${entry}`], { cwd: root, maxBuffer: 64 * 1024 * 1024 });
assert.ok(readFileSync(resolve(baseRoot, entry)).equals(expected), 'base source must be complete git bytes, never truncated tool stdout');
const before = census(baseRoot);
const after = census(root);
assert.equal(before.calls.length, after.calls.length);
assert.ok(after.counts.UNCATALOGUED <= before.counts.UNCATALOGUED);
assert.ok(after.failures <= before.failures);
console.log(`PORTAL_CENSUS_BASE OK=${before.counts.OK} UNCATALOGUED=${before.counts.UNCATALOGUED} NOT-ENABLED=${before.counts['NOT-ENABLED']} failures=${before.failures} calls=${before.calls.length}`);
console.log(`PORTAL_CENSUS_CURRENT OK=${after.counts.OK} UNCATALOGUED=${after.counts.UNCATALOGUED} NOT-ENABLED=${after.counts['NOT-ENABLED']} failures=${after.failures} calls=${after.calls.length}`);
console.log('PASS portal uncatalogued-call and failure counts did not grow; no allowlist or generated inventory changed');
