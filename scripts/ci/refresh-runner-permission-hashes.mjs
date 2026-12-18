#!/usr/bin/env node
// Refresh provenance only; changed permissions still require independent review.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkInventory, collectSources } from '../check-agent-runner-permissions.mjs';

export function refreshedInventory(root, commit) {
  if (!/^[a-f0-9]{40}$/.test(commit)) throw new Error('exact source commit required');
  const text = readFileSync(resolve(root, 'docs/security/agent-runner-permissions.json'), 'utf8');
  const original = JSON.parse(text);
  const sources = collectSources(root);
  const paths = original.sources.map((source) => source.path);
  if (JSON.stringify(paths) !== JSON.stringify(Object.keys(sources))) {
    throw new Error('source path changes require independent review');
  }
  let result = text.replace(/("sourceCommit"\s*:\s*")[^"]+(")/, (_match, prefix, suffix) => prefix + commit + suffix);
  for (const source of original.sources) {
    const sha = createHash('sha256').update(sources[source.path]).digest('hex');
    const pattern = new RegExp(`("sha256"\\s*:\\s*")${source.sha256}(")`);
    result = result.replace(pattern, (_match, prefix, suffix) => prefix + sha + suffix);
  }
  const errors = checkInventory(root, JSON.parse(result));
  if (errors.length) throw new Error(errors.join('\n'));
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3 || process.argv[2] !== '--write') throw new Error('Usage: refresh-runner-permission-hashes.mjs --write');
  const root = resolve(import.meta.dirname, '../..');
  const commit = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' });
  if (commit.status !== 0) throw new Error(commit.stderr);
  writeFileSync(resolve(root, 'docs/security/agent-runner-permissions.json'), refreshedInventory(root, commit.stdout.trim()));
  console.log('PASS: refreshed only reviewed runner inventory source hashes and sourceCommit');
}
