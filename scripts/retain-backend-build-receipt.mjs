#!/usr/bin/env node
// INV-VERIFY-037 / G2.2: retain exact emitted bytes, not a floating dist/ alias.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  lstatSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
  existsSync,
} from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
if (args.length === 1 && args[0] === '--selftest') {
  execFileSync(
    process.execPath,
    [
      '--test',
      '--test-concurrency=3',
      new URL('./backend-build-receipt.test.mjs', import.meta.url).pathname,
    ],
    { stdio: 'inherit' }
  );
  process.exit(0);
}
const requireClean = args.includes('--require-clean');
const check = args.includes('--check');
const roots = args.filter((arg) => !arg.startsWith('--'));
if (roots.length > 1 || args.length !== roots.length + Number(requireClean) + Number(check)) {
  throw new Error(
    'usage: node scripts/retain-backend-build-receipt.mjs [ROOT] [--check] [--require-clean] | --selftest'
  );
}
const root = resolve(roots[0] ?? '.');
const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
const gitBytes = (...args) => execFileSync('git', ['-C', root, ...args], { maxBuffer: 1 << 28 });
const hash = (bytes) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
const commit = git('rev-parse', 'HEAD');
const tree = git('rev-parse', 'HEAD^{tree}');
const status = () =>
  gitBytes('status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=none');
const inputStatus = status();
if (!check && requireClean && inputStatus.length !== 0) {
  throw new Error(
    'dirty build inputs: --require-clean requires no staged, unstaged or non-ignored untracked inputs; commit the candidate and rebuild'
  );
}
const trackedDiff = gitBytes('diff', 'HEAD', '--binary');
const index = gitBytes('ls-files', '-s', '-z');
const headCatalogue = execFileSync(
  'git',
  ['-C', root, 'show', 'HEAD:backend/operation-catalogue.json'],
  { maxBuffer: 1 << 28 }
);
const headCatalogueSha256 = hash(headCatalogue);
const target = resolve(root, git('rev-parse', '--git-path', 'backend-build-receipt'));

function inventory(directory, prefix = '') {
  if (!lstatSync(directory).isDirectory())
    throw new Error(`unsupported artifact directory: ${directory}`);
  const files = [];
  for (const name of readdirSync(directory).sort()) {
    const path = join(directory, name);
    const relative = prefix ? `${prefix}/${name}` : name;
    const stat = lstatSync(path);
    if (stat.isDirectory()) files.push(...inventory(path, relative));
    else if (stat.isFile()) files.push({ path: relative, digest: hash(readFileSync(path)) });
    else throw new Error(`unsupported artifact entry: ${relative}`);
  }
  return files;
}

function verifyArtifact(receipt, directory) {
  const files = inventory(directory);
  if (
    JSON.stringify(files) !== JSON.stringify(receipt.files) ||
    hash(JSON.stringify(files)) !== receipt.artifact_digest
  ) {
    throw new Error('invalid retained receipt: copied artifact inventory differs');
  }
  const bytes = readFileSync(join(directory, 'operation-catalogue.build.json'));
  const catalogue = JSON.parse(bytes);
  if (
    hash(bytes) !== receipt.catalogue_sha256 ||
    catalogue.catalogue_sha256 !== headCatalogueSha256 ||
    receipt.head_catalogue_sha256 !== headCatalogueSha256 ||
    ['catalogue_digest', 'catalogue_count', 'built_route_count'].some(
      (key) => catalogue[key] !== receipt[key]
    )
  ) {
    throw new Error('invalid retained receipt: catalogue binding differs');
  }
}

function recheckInputs() {
  if (
    git('rev-parse', 'HEAD') !== commit ||
    git('rev-parse', 'HEAD^{tree}') !== tree ||
    !status().equals(inputStatus) ||
    !gitBytes('diff', 'HEAD', '--binary').equals(trackedDiff) ||
    !gitBytes('ls-files', '-s', '-z').equals(index)
  ) {
    throw new Error('build inputs changed during retention; rebuild and retry');
  }
}

if (check) {
  const receipt = JSON.parse(readFileSync(join(target, 'receipt.json')));
  if (
    receipt.schema !== 'brightpath.backend-build.retained.v1' ||
    !['engineering', 'require-clean'].includes(receipt.acceptance_mode)
  ) {
    throw new Error('invalid retained receipt: unsupported schema or acceptance mode');
  }
  if (receipt.commit !== commit) throw new Error('stale retained receipt: HEAD differs');
  if (receipt.tree !== tree) throw new Error('stale retained receipt: tree differs');
  if (
    receipt.input_clean !== (inputStatus.length === 0) ||
    receipt.input_status_digest !== hash(inputStatus) ||
    receipt.index_digest !== hash(index) ||
    receipt.tracked_diff_digest !== hash(trackedDiff)
  ) {
    throw new Error('stale retained receipt: source state differs');
  }
  if (requireClean && (receipt.acceptance_mode !== 'require-clean' || !receipt.input_clean)) {
    throw new Error('invalid retained receipt: clean acceptance required');
  }
  verifyArtifact(receipt, join(target, 'dist'));
  recheckInputs();
  console.log(
    `PASS: retained backend build receipt CURRENT commit=${commit} artifact=${receipt.artifact_digest} path=${target}`
  );
  process.exit(0);
}

const dist = join(root, 'backend/dist');
const catalogueBytes = readFileSync(join(dist, 'operation-catalogue.build.json'));
const catalogue = JSON.parse(catalogueBytes);
// Bind to the candidate: dist must have been built from the catalogue committed at HEAD.
if (catalogue.catalogue_sha256 !== headCatalogueSha256) {
  throw new Error(
    `stale build output: dist catalogue_sha256 ${catalogue.catalogue_sha256} != HEAD backend/operation-catalogue.json ${headCatalogueSha256}; rebuild at HEAD`
  );
}
const files = inventory(dist);
const receipt = {
  schema: 'brightpath.backend-build.retained.v1',
  status: 'engineering receipt: confers no release approval (INV-AUTHZ-028)',
  commit,
  tree,
  acceptance_mode: requireClean ? 'require-clean' : 'engineering',
  input_clean: inputStatus.length === 0,
  input_status_digest: hash(inputStatus),
  index_digest: hash(index),
  tracked_diff_digest: hash(trackedDiff),
  artifact_digest: hash(JSON.stringify(files)),
  catalogue_sha256: hash(catalogueBytes),
  head_catalogue_sha256: headCatalogueSha256,
  catalogue_digest: catalogue.catalogue_digest,
  catalogue_count: catalogue.catalogue_count,
  built_route_count: catalogue.built_route_count,
  files,
};
recheckInputs();
if (existsSync(target)) throw new Error(`receipt already exists: ${target}`);
// Serialize publishers and expose only a fully verified directory, never a partial receipt.
const lock = `${target}.lock`;
mkdirSync(lock);
let staging;
try {
  if (existsSync(target)) throw new Error(`receipt already exists: ${target}`);
  staging = mkdtempSync(`${target}.staging-`);
  cpSync(dist, join(staging, 'dist'), { recursive: true });
  verifyArtifact(receipt, join(staging, 'dist'));
  writeFileSync(join(staging, 'receipt.json'), `${JSON.stringify(receipt, null, 2)}\n`);
  recheckInputs();
  renameSync(staging, target);
} finally {
  if (staging && existsSync(staging)) rmSync(staging, { recursive: true });
  rmdirSync(lock);
}
console.log(
  `PASS: retained backend build receipt commit=${commit} artifact=${receipt.artifact_digest} catalogue=${receipt.catalogue_digest} files=${files.length} mode=${receipt.acceptance_mode} input_clean=${receipt.input_clean} path=${target}`
);
