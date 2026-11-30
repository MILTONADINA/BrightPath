#!/usr/bin/env node

import { createHash, randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import {
  mkdir,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import { lstatSync, readFileSync, readlinkSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RECEIPT_SCHEMA = 1;
const PROFILE_ID = 'backend-clean-no-app-env-v1';
const COVERAGE_FLOORS = Object.freeze({
  statements: 99,
  branches: 81,
  functions: 99,
  lines: 99,
});

const MUTATION_BASELINE = 'backend/.mutation-score-baseline.json';

/**
 * Scorecard row A5 (INV-VERIFY-070): the allowlist hash and the per-file mutation
 * scores in force at this HEAD. Read from the tracked baseline, so they are bound
 * by the same HEAD/trackedState as the rest of the receipt. Null when the
 * repository carries no baseline (nothing recorded, nothing claimed).
 */
async function readMutationRecord(repoRoot) {
  let baseline;
  try {
    baseline = JSON.parse(await readFile(path.join(repoRoot, MUTATION_BASELINE), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new Error(`cannot read ${MUTATION_BASELINE}: ${error.message}`);
  }
  return {
    allowlistSha256: baseline.allowlistSha256,
    stryker: baseline.stryker,
    scores: Object.fromEntries(
      Object.entries(baseline.files ?? {}).map(([file, c]) => [file, c.score]),
    ),
  };
}

function runGit(repoRoot, args, { encoding = null } = {}) {
  const result = spawnSync('git', args, {
    cwd: repoRoot,
    encoding,
    maxBuffer: 256 * 1024 * 1024,
  });
  if (result.status !== 0 || result.error) {
    const detail = result.error?.message ?? String(result.stderr ?? '').trim();
    throw new Error(`git ${args.join(' ')} failed: ${detail || `exit ${result.status}`}`);
  }
  return result.stdout;
}

export function resolveRepoRoot(cwd = process.cwd()) {
  return String(
    runGit(cwd, ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }),
  ).trim();
}

class RepositoryStateChangedDuringCapture extends Error {}

function listUntrackedBackendPaths(repoRoot) {
  return runGit(repoRoot, [
    'ls-files',
    '--others',
    '--exclude-standard',
    '-z',
    '--',
    'backend',
  ])
    .toString('utf8')
    .split('\0')
    .filter(Boolean)
    .sort();
}

function captureRepositoryStateOnce(repoRoot, hooks, attempt) {
  const head = String(
    runGit(repoRoot, ['rev-parse', '--verify', 'HEAD'], { encoding: 'utf8' }),
  ).trim();
  const untrackedBackendPaths = listUntrackedBackendPaths(repoRoot);
  const untrackedBackend = [];
  for (const relativePath of untrackedBackendPaths) {
    const absolutePath = path.resolve(repoRoot, relativePath);
    hooks.beforeReadUntrackedPath?.({ absolutePath, relativePath, attempt });
    let stat;
    let content;
    try {
      stat = lstatSync(absolutePath);
      content = stat.isSymbolicLink()
        ? Buffer.from(readlinkSync(absolutePath))
        : stat.isFile()
          ? readFileSync(absolutePath)
          : Buffer.alloc(0);
    } catch (error) {
      if (error?.code === 'ENOENT') {
        throw new RepositoryStateChangedDuringCapture(
          `backend input disappeared during state capture: ${relativePath}`,
        );
      }
      throw error;
    }
    const kind = stat.isSymbolicLink() ? 'symlink' : stat.isFile() ? 'file' : 'other';
    untrackedBackend.push(
      Buffer.from(`${relativePath}\0${kind}\0${stat.mode.toString(8)}\0`),
      content,
      Buffer.from('\0'),
    );
  }
  hooks.beforeConfirmUntrackedPaths?.({ attempt });
  const confirmedPaths = listUntrackedBackendPaths(repoRoot);
  if (JSON.stringify(confirmedPaths) !== JSON.stringify(untrackedBackendPaths)) {
    throw new RepositoryStateChangedDuringCapture(
      'backend untracked inputs changed during state capture',
    );
  }
  const components = [
    Buffer.from('INDEX\0'),
    runGit(repoRoot, [
      'diff',
      '--cached',
      '--no-ext-diff',
      '--binary',
      '--full-index',
      '--no-renames',
      'HEAD',
      '--',
    ]),
    Buffer.from('\0WORKTREE\0'),
    runGit(repoRoot, [
      'diff',
      '--no-ext-diff',
      '--binary',
      '--full-index',
      '--no-renames',
      '--',
    ]),
    Buffer.from('\0STATUS\0'),
    runGit(repoRoot, [
      'status',
      '--porcelain=v2',
      '-z',
      '--untracked-files=no',
      '--ignore-submodules=none',
    ]),
    Buffer.from('\0BACKEND_UNTRACKED\0'),
    ...untrackedBackend,
  ];
  return {
    head,
    trackedState: createHash('sha256').update(Buffer.concat(components)).digest('hex'),
  };
}

export function captureRepositoryState(
  repoRoot,
  { maxAttempts = 3, hooks = {} } = {},
) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return captureRepositoryStateOnce(repoRoot, hooks, attempt);
    } catch (error) {
      if (!(error instanceof RepositoryStateChangedDuringCapture)) throw error;
      if (attempt === maxAttempts) {
        throw new Error(
          `backend source changed during ${maxAttempts} state-capture attempts: ${error.message}`,
        );
      }
    }
  }
  throw new Error('backend state capture exhausted without a result');
}

function defaultReceiptPath(repoRoot) {
  const gitPath = String(
    runGit(
      repoRoot,
      ['rev-parse', '--git-path', 'brightpath-verification/backend.json'],
      { encoding: 'utf8' },
    ),
  ).trim();
  return path.resolve(repoRoot, gitPath);
}

function resolveReceiptPath(repoRoot, requestedPath) {
  return requestedPath
    ? path.resolve(repoRoot, requestedPath)
    : defaultReceiptPath(repoRoot);
}

function receiptLogPath(receiptPath) {
  return receiptPath.endsWith('.json')
    ? `${receiptPath.slice(0, -'.json'.length)}.log`
    : `${receiptPath}.log`;
}

function stripAnsi(value) {
  return value.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, '');
}

function parseJestSummary(output, label) {
  const line = stripAnsi(output)
    .split(/\r?\n/)
    .find((candidate) => candidate.trimStart().startsWith(`${label}:`));
  if (!line) throw new Error(`missing ${label}: summary`);
  const number = (name, required = false) => {
    const match = line.match(new RegExp(`(\\d+)\\s+${name}`));
    if (!match && required) throw new Error(`malformed ${label}: summary: ${line.trim()}`);
    return match ? Number(match[1]) : 0;
  };
  const summary = {
    failed: number('failed'),
    skipped: number('skipped'),
    passed: number('passed', true),
    total: number('total', true),
  };
  if (
    summary.failed !== 0 ||
    summary.skipped !== 0 ||
    summary.passed <= 0 ||
    summary.passed + summary.failed + summary.skipped !== summary.total
  ) {
    throw new Error(`${label} did not pass cleanly: ${line.trim()}`);
  }
  return summary;
}

function parseCoverage(output) {
  const match = stripAnsi(output).match(
    /^\s*All files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/m,
  );
  if (!match) throw new Error('missing All files coverage summary');
  const coverage = {
    statements: Number(match[1]),
    branches: Number(match[2]),
    functions: Number(match[3]),
    lines: Number(match[4]),
  };
  for (const [metric, floor] of Object.entries(COVERAGE_FLOORS)) {
    if (!Number.isFinite(coverage[metric]) || coverage[metric] < floor) {
      throw new Error(
        `${metric} coverage ${coverage[metric]} is below the canonical floor ${floor}`,
      );
    }
  }
  return coverage;
}

/**
 * The dependency tree the canonical run is allowed to test against.
 *
 * `/app/node_modules` is an anonymous volume owned by this one `docker run`.
 * Every canonical run starts with an empty dependency tree and executes
 * `npm ci` from the exact tracked lockfile before loading product code. It
 * therefore neither reads nor writes the shared `bp_nm` volume used by focused
 * developer tests, and `--rm` disposes the anonymous volume with the container.
 * The fingerprint remains in the receipt so a later check binds the declared
 * dependency inputs as well as the freshly installed tree.
 */
const DEPENDENCY_INPUTS = Object.freeze(['package.json', 'package-lock.json']);

export function computeDependencyFingerprint(repoRoot) {
  const hash = createHash('sha256');
  for (const name of DEPENDENCY_INPUTS) {
    const absolutePath = path.join(repoRoot, 'backend', name);
    let content;
    try {
      content = readFileSync(absolutePath);
    } catch {
      // An absent lockfile is a distinct, recorded state — never a silent
      // "same as before".
      content = Buffer.from('ABSENT');
    }
    hash.update(Buffer.from(`${name}\0`));
    hash.update(content);
    hash.update(Buffer.from('\0'));
  }
  return hash.digest('hex');
}

function containerCommand() {
  // Fail-closed: `set -eu` means a failed install aborts before any test runs,
  // and the caller deletes the receipt on a non-zero exit.
  return [
    'set -eu',
    'echo "BP_DEPS install: fresh anonymous node_modules from backend/package-lock.json"',
    'npm ci --workspaces=false --include-workspace-root=false',
    'echo "BP_DEPS current: $BP_DEPS_FINGERPRINT"',
    // Invoke generation in the canonical command itself. A package lifecycle
    // hook is editable ambient configuration, not a verified precondition.
    'npx prisma generate',
    'npm run test:cov -- --maxWorkers=2',
  ].join('\n');
}

function dockerArguments(repoRoot, profilePath, dependencyFingerprint) {
  return [
    'run',
    '--rm',
    '--mount',
    `type=bind,src=${path.join(repoRoot, 'backend')},dst=/app`,
    '--mount',
    `type=bind,src=${profilePath},dst=/app/.env,readonly`,
    '--mount',
    'type=volume,dst=/app/node_modules',
    '--mount',
    'type=volume,src=bp_npmcache,dst=/root/.npm',
    '--workdir',
    '/app',
    'node:24',
    'env',
    '-i',
    'HOME=/root',
    'PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
    'NODE_OPTIONS=--max-old-space-size=8192',
    `BP_DEPS_FINGERPRINT=${dependencyFingerprint}`,
    'bash',
    '-c',
    containerCommand(),
  ];
}

async function spawnDocker(args, repoRoot) {
  return await new Promise((resolve, reject) => {
    const child = spawn('docker', args, {
      cwd: repoRoot,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const chunks = [];
    const capture = (stream, destination) => {
      stream.on('data', (chunk) => {
        chunks.push(Buffer.from(chunk));
        destination.write(chunk);
      });
    };
    capture(child.stdout, process.stdout);
    capture(child.stderr, process.stderr);
    child.once('error', reject);
    child.once('close', (status, signal) => {
      resolve({
        status: status ?? 1,
        signal,
        output: Buffer.concat(chunks).toString('utf8'),
      });
    });
  });
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

async function writeJsonAtomic(targetPath, value) {
  const temporaryPath = `${targetPath}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, {
    mode: 0o600,
  });
  await rename(temporaryPath, targetPath);
}

export async function runCanonicalBackendVerification({
  repoRoot = resolveRepoRoot(),
  receiptPath: requestedReceiptPath,
} = {}) {
  const receiptPath = resolveReceiptPath(repoRoot, requestedReceiptPath);
  const logPath = receiptLogPath(receiptPath);
  const directory = path.dirname(receiptPath);
  const profilePath = path.join(
    directory,
    `.backend-test-profile.${process.pid}.${randomUUID()}.env`,
  );
  await mkdir(directory, { recursive: true });
  await rm(receiptPath, { force: true });
  await rm(logPath, { force: true });

  const startedAt = new Date().toISOString();
  const before = captureRepositoryState(repoRoot);
  try {
    const info = spawnSync('docker', ['info'], {
      cwd: repoRoot,
      env: process.env,
      stdio: 'ignore',
    });
    if (info.status !== 0 || info.error) {
      throw new Error(`docker info failed${info.error ? `: ${info.error.message}` : ''}`);
    }

    // Mask the bind-mounted checkout's ignored backend/.env with an owned,
    // empty file. Jest supplies NODE_ENV=test itself; no application config is
    // admitted into the canonical process.
    await writeFile(profilePath, '', { mode: 0o600 });
    const dependencyFingerprint = computeDependencyFingerprint(repoRoot);
    const docker = await spawnDocker(
      dockerArguments(repoRoot, profilePath, dependencyFingerprint),
      repoRoot,
    );
    await writeFile(logPath, docker.output, { mode: 0o600 });
    if (docker.status !== 0 || docker.signal) {
      throw new Error(
        `backend Docker test exited ${docker.status}` +
          (docker.signal ? ` after signal ${docker.signal}` : ''),
      );
    }

    const testSuites = parseJestSummary(docker.output, 'Test Suites');
    const tests = parseJestSummary(docker.output, 'Tests');
    const coverage = parseCoverage(docker.output);
    const after = captureRepositoryState(repoRoot);
    if (before.head !== after.head) {
      throw new Error(`HEAD changed during verification (${before.head} -> ${after.head})`);
    }
    if (before.trackedState !== after.trackedState) {
      throw new Error('tracked state changed during verification');
    }

    const receipt = {
      schema: RECEIPT_SCHEMA,
      gate: 'backend-test-cov',
      result: 'PASS',
      profile: PROFILE_ID,
      head: before.head,
      trackedState: before.trackedState,
      dependencies: { fingerprint: dependencyFingerprint, inputs: [...DEPENDENCY_INPUTS] },
      startedAt,
      endedAt: new Date().toISOString(),
      testSuites,
      tests,
      coverage,
      mutation: await readMutationRecord(repoRoot),
      logFile: path.basename(logPath),
      logSha256: sha256(await readFile(logPath)),
    };
    await writeJsonAtomic(receiptPath, receipt);
    await assertCanonicalBackendReceiptCurrent({ repoRoot, receiptPath });
    process.stdout.write(
      `CANONICAL_BACKEND_VERIFICATION PASS head=${receipt.head} ` +
        `tracked=${receipt.trackedState}\n`,
    );
    return receipt;
  } catch (error) {
    await rm(receiptPath, { force: true });
    throw error;
  } finally {
    await rm(profilePath, { force: true });
  }
}

export async function assertCanonicalBackendReceiptCurrent({
  repoRoot = resolveRepoRoot(),
  receiptPath: requestedReceiptPath,
} = {}) {
  const receiptPath = resolveReceiptPath(repoRoot, requestedReceiptPath);
  let receipt;
  try {
    receipt = JSON.parse(await readFile(receiptPath, 'utf8'));
  } catch (error) {
    throw new Error(`cannot read canonical backend receipt ${receiptPath}: ${error.message}`);
  }
  if (
    receipt.schema !== RECEIPT_SCHEMA ||
    receipt.gate !== 'backend-test-cov' ||
    receipt.result !== 'PASS' ||
    receipt.profile !== PROFILE_ID
  ) {
    throw new Error('canonical backend receipt has an unsupported or non-passing shape');
  }

  // The dependency tree is evidence like any other input. A receipt written
  // before this binding existed cannot say which tree produced it, so it is
  // stale by definition rather than accepted by default.
  const dependencyFingerprint = computeDependencyFingerprint(repoRoot);
  if (typeof receipt.dependencies?.fingerprint !== 'string') {
    throw new Error(
      'canonical backend receipt records no dependency fingerprint — rerun the verification',
    );
  }
  if (receipt.dependencies.fingerprint !== dependencyFingerprint) {
    throw new Error(
      'canonical backend receipt is stale: backend dependencies changed ' +
        `(${receipt.dependencies.fingerprint.slice(0, 12)} -> ${dependencyFingerprint.slice(0, 12)})`,
    );
  }

  const current = captureRepositoryState(repoRoot);
  if (receipt.head !== current.head) {
    throw new Error(`canonical backend receipt is stale: HEAD is ${current.head}`);
  }
  if (receipt.trackedState !== current.trackedState) {
    throw new Error('canonical backend receipt is stale: tracked state changed');
  }

  const logPath = path.join(path.dirname(receiptPath), receipt.logFile ?? '');
  let log;
  try {
    log = await readFile(logPath);
  } catch (error) {
    throw new Error(`canonical backend receipt log is unavailable: ${error.message}`);
  }
  if (sha256(log) !== receipt.logSha256) {
    throw new Error('canonical backend receipt log hash does not match');
  }
  const output = log.toString('utf8');
  const parsedSuites = parseJestSummary(output, 'Test Suites');
  const parsedTests = parseJestSummary(output, 'Tests');
  const parsedCoverage = parseCoverage(output);
  if (
    JSON.stringify(parsedSuites) !== JSON.stringify(receipt.testSuites) ||
    JSON.stringify(parsedTests) !== JSON.stringify(receipt.tests) ||
    JSON.stringify(parsedCoverage) !== JSON.stringify(receipt.coverage)
  ) {
    throw new Error('canonical backend receipt metrics do not match its log');
  }
  if (
    JSON.stringify(receipt.mutation ?? null) !==
    JSON.stringify(await readMutationRecord(repoRoot))
  ) {
    throw new Error('canonical backend receipt mutation record does not match the baseline');
  }
  return receipt;
}

function parseCli(argv) {
  const [command, ...rest] = argv;
  if (!['run', 'check'].includes(command)) {
    throw new Error(
      'usage: node scripts/canonical-backend-verification.mjs <run|check> [--receipt PATH]',
    );
  }
  let receiptPath;
  for (let index = 0; index < rest.length; index += 1) {
    if (rest[index] !== '--receipt' || !rest[index + 1] || receiptPath) {
      throw new Error('only one --receipt PATH option is supported');
    }
    receiptPath = rest[index + 1];
    index += 1;
  }
  return { command, receiptPath };
}

async function main() {
  const { command, receiptPath } = parseCli(process.argv.slice(2));
  const repoRoot = resolveRepoRoot();
  if (command === 'run') {
    await runCanonicalBackendVerification({ repoRoot, receiptPath });
    return;
  }
  const receipt = await assertCanonicalBackendReceiptCurrent({ repoRoot, receiptPath });
  process.stdout.write(
    `CANONICAL_BACKEND_RECEIPT CURRENT head=${receipt.head} ` +
      `tracked=${receipt.trackedState} suites=${receipt.testSuites.passed}/${receipt.testSuites.total} ` +
      `tests=${receipt.tests.passed}/${receipt.tests.total}\n`,
  );
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
) {
  main().catch((error) => {
    process.stderr.write(`FAIL: ${error.message}\n`);
    process.exitCode = 1;
  });
}
