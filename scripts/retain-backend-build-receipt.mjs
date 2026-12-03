#!/usr/bin/env node
// INV-VERIFY-037 / G2.2: retain exact emitted bytes, not a floating dist/ alias.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, lstatSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? '.');
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
const hash = (bytes) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
const commit = git('rev-parse', 'HEAD');
const dist = join(root, 'backend/dist');
const catalogueBytes = readFileSync(join(dist, 'operation-catalogue.build.json'));
const catalogue = JSON.parse(catalogueBytes);
// Bind to the candidate: dist must have been built from the catalogue committed at HEAD.
const headCatalogue = execFileSync('git', ['-C', root, 'show', 'HEAD:backend/operation-catalogue.json'], { maxBuffer: 1 << 28 });
const headCatalogueSha256 = hash(headCatalogue);
if (catalogue.catalogue_sha256 !== headCatalogueSha256) {
  throw new Error(`stale build output: dist catalogue_sha256 ${catalogue.catalogue_sha256} != HEAD backend/operation-catalogue.json ${headCatalogueSha256}; rebuild at HEAD`);
}
const files = [];
function inventory(directory, prefix = '') {
  for (const name of readdirSync(directory).sort()) {
    const path = join(directory, name);
    const relative = prefix ? `${prefix}/${name}` : name;
    const stat = lstatSync(path);
    if (stat.isDirectory()) inventory(path, relative);
    else if (stat.isFile()) files.push({ path: relative, digest: hash(readFileSync(path)) });
    else throw new Error(`unsupported artifact entry: ${relative}`);
  }
}
inventory(dist);
const receipt = {
  schema: 'brightpath.backend-build.retained.v1',
  status: 'engineering receipt: confers no release approval (INV-AUTHZ-028)',
  commit,
  tracked_diff_digest: hash(execFileSync('git', ['-C', root, 'diff', 'HEAD', '--binary'])),
  artifact_digest: hash(JSON.stringify(files)),
  catalogue_sha256: hash(catalogueBytes),
  head_catalogue_sha256: headCatalogueSha256,
  catalogue_digest: catalogue.catalogue_digest,
  catalogue_count: catalogue.catalogue_count,
  built_route_count: catalogue.built_route_count,
  files,
};
const target = resolve(root, git('rev-parse', '--git-path', 'backend-build-receipt'));
if (existsSync(target)) throw new Error(`receipt already exists: ${target}`);
mkdirSync(target, { recursive: true });
cpSync(dist, join(target, 'dist'), { recursive: true });
writeFileSync(join(target, 'receipt.json'), `${JSON.stringify(receipt, null, 2)}\n`);
console.log(`PASS: retained backend build receipt commit=${commit} artifact=${receipt.artifact_digest} catalogue=${receipt.catalogue_digest} files=${files.length} path=${target}`);
