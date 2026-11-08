#!/usr/bin/env node
// Mechanized ci-local-gates PASS receipt (INV-VERIFY-088).
//
//   run   executes `bash scripts/ci-local-gates.sh` in a fresh process and
//         records a PASS receipt only when the run exits 0, its final line is
//         exactly "GATES: ALL PASS", and the tracked tree is clean and
//         unchanged across the run.
//   check prints CI_LOCAL_GATES_RECEIPT CURRENT only when the receipt matches
//         the current HEAD, tree digest, gate script digest, log hash and its
//         own content digest. Anything else exits non-zero with the reason.
//
// The receipt lives under the git directory, never in the working tree, so it
// cannot itself make the tree dirty. The receipt digest detects an edited
// receipt; it is not a signature, so a deliberate forgery is not detected.

import { createHash, randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RECEIPT_SCHEMA = 1;
const GATE_ID = 'ci-local-gates';
const DEFAULT_GATES_SCRIPT = path.join('scripts', 'ci-local-gates.sh');
const PASS_LINE = 'GATES: ALL PASS';
// Test-only override. Honoured ONLY inside a node:test process (NODE_TEST_CONTEXT
// is set by `node --test`), so no production run or check can be pointed at a stub.
const TEST_GATES_ENV = 'CI_LOCAL_GATES_TEST_SCRIPT';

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
  return String(runGit(cwd, ['rev-parse', '--show-toplevel'], { encoding: 'utf8' })).trim();
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex');
}

// Stable serialisation so the receipt digest does not depend on key order.
function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, canonicalize(value[key])]),
    );
  }
  return value;
}

function receiptDigest(body) {
  return sha256(JSON.stringify(canonicalize(body)));
}

export function resolveGatesScript(repoRoot) {
  const override = process.env[TEST_GATES_ENV];
  if (override && process.env.NODE_TEST_CONTEXT) return path.resolve(override);
  return path.join(repoRoot, DEFAULT_GATES_SCRIPT);
}

function resolveReceiptPath(repoRoot) {
  const gitPath = String(
    runGit(repoRoot, ['rev-parse', '--git-path', 'brightpath-verification/ci-local-gates.json'], {
      encoding: 'utf8',
    }),
  ).trim();
  return path.resolve(repoRoot, gitPath);
}

function receiptLogPath(receiptPath) {
  return receiptPath.replace(/\.json$/, '.log');
}

function lastLine(output) {
  return output
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .pop() ?? '';
}

// Clean tree is a precondition of both run and check. Ignored files are
// excluded by git status; untracked non-ignored files are listed individually.
function captureState(repoRoot) {
  const head = String(runGit(repoRoot, ['rev-parse', '--verify', 'HEAD'], { encoding: 'utf8' })).trim();
  const treeOid = String(
    runGit(repoRoot, ['rev-parse', '--verify', 'HEAD^{tree}'], { encoding: 'utf8' }),
  ).trim();
  const status = runGit(repoRoot, [
    'status',
    '--porcelain=v2',
    '-z',
    '--untracked-files=all',
    '--ignore-submodules=none',
  ]).toString('utf8');
  if (status.length > 0) {
    const entries = status.split('\0').filter(Boolean).slice(0, 3);
    throw new Error(`working tree is dirty; refusing to bind a receipt: ${entries.join(' | ')}`);
  }
  const treeDigest = sha256(
    Buffer.concat([
      Buffer.from(`HEAD\0${head}\0TREE\0${treeOid}\0INDEX\0`),
      runGit(repoRoot, ['ls-files', '--stage', '-z']),
      Buffer.from('\0DIFF_CACHED\0'),
      runGit(repoRoot, ['diff', '--cached', '--no-ext-diff', '--binary', '--full-index', '--no-renames', 'HEAD', '--']),
      Buffer.from('\0DIFF_WORKTREE\0'),
      runGit(repoRoot, ['diff', '--no-ext-diff', '--binary', '--full-index', '--no-renames', '--']),
    ]),
  );
  return { head, treeOid, treeDigest };
}

async function spawnGates(gatesScript, repoRoot) {
  return await new Promise((resolve, reject) => {
    const child = spawn('bash', [gatesScript], {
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
      resolve({ status: status ?? 1, signal, output: Buffer.concat(chunks).toString('utf8') });
    });
  });
}

async function writeJsonAtomic(targetPath, value) {
  const temporaryPath = `${targetPath}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  await rename(temporaryPath, targetPath);
}

export async function runCiLocalGates({ repoRoot = resolveRepoRoot() } = {}) {
  const receiptPath = resolveReceiptPath(repoRoot);
  const logPath = receiptLogPath(receiptPath);
  const gatesScript = resolveGatesScript(repoRoot);
  await mkdir(path.dirname(receiptPath), { recursive: true });
  await rm(receiptPath, { force: true });
  await rm(logPath, { force: true });

  const startedAt = new Date().toISOString();
  try {
    const before = captureState(repoRoot);
    const gates = await spawnGates(gatesScript, repoRoot);
    await writeFile(logPath, gates.output, { mode: 0o600 });
    if (gates.status !== 0 || gates.signal) {
      throw new Error(
        `ci-local gates exited ${gates.status}` + (gates.signal ? ` after signal ${gates.signal}` : ''),
      );
    }
    const finalLine = lastLine(gates.output);
    if (finalLine !== PASS_LINE) {
      throw new Error(`ci-local gates did not end with "${PASS_LINE}" (last line: "${finalLine.slice(0, 120)}")`);
    }
    const after = captureState(repoRoot);
    if (after.head !== before.head) {
      throw new Error(`HEAD changed during ci-local gates (${before.head} -> ${after.head})`);
    }
    if (after.treeDigest !== before.treeDigest) {
      throw new Error('working tree changed during ci-local gates; no receipt written');
    }
    const body = {
      schema: RECEIPT_SCHEMA,
      gate: GATE_ID,
      result: 'PASS',
      head: before.head,
      treeOid: before.treeOid,
      treeDigest: before.treeDigest,
      gatesScript: path.relative(repoRoot, gatesScript),
      gatesScriptSha256: sha256(await readFile(gatesScript)),
      startedAt,
      endedAt: new Date().toISOString(),
      logFile: path.basename(logPath),
      logSha256: sha256(await readFile(logPath)),
    };
    const receipt = { ...body, receiptSha256: receiptDigest(body) };
    await writeJsonAtomic(receiptPath, receipt);
    await assertCiLocalGatesReceiptCurrent({ repoRoot });
    process.stdout.write(`CI_LOCAL_GATES_RECEIPT PASS head=${receipt.head} tree=${receipt.treeDigest}\n`);
    return receipt;
  } catch (error) {
    await rm(receiptPath, { force: true });
    throw error;
  }
}

export async function assertCiLocalGatesReceiptCurrent({ repoRoot = resolveRepoRoot() } = {}) {
  const receiptPath = resolveReceiptPath(repoRoot);
  let receipt;
  try {
    receipt = JSON.parse(await readFile(receiptPath, 'utf8'));
  } catch (error) {
    throw new Error(`cannot read ci-local gates receipt ${receiptPath}: ${error.message}`);
  }
  if (
    !receipt ||
    typeof receipt !== 'object' ||
    receipt.schema !== RECEIPT_SCHEMA ||
    receipt.gate !== GATE_ID ||
    receipt.result !== 'PASS'
  ) {
    throw new Error('ci-local gates receipt has an unsupported or non-passing shape');
  }
  const { receiptSha256, ...body } = receipt;
  if (receiptSha256 !== receiptDigest(body)) {
    throw new Error('ci-local gates receipt digest does not match its contents (edited or truncated)');
  }
  const current = captureState(repoRoot);
  if (receipt.head !== current.head) {
    throw new Error(`ci-local gates receipt is stale: HEAD is ${current.head}`);
  }
  if (receipt.treeDigest !== current.treeDigest) {
    throw new Error('ci-local gates receipt is stale: tracked or untracked state changed');
  }
  const gatesScript = resolveGatesScript(repoRoot);
  if (receipt.gatesScript !== path.relative(repoRoot, gatesScript)) {
    throw new Error(`ci-local gates receipt was produced by a different gate script (${receipt.gatesScript})`);
  }
  if (receipt.gatesScriptSha256 !== sha256(await readFile(gatesScript))) {
    throw new Error('ci-local gates receipt is stale: gate script content changed');
  }
  const logPath = path.join(path.dirname(receiptPath), receipt.logFile ?? '');
  let log;
  try {
    log = await readFile(logPath);
  } catch (error) {
    throw new Error(`ci-local gates receipt log is unavailable: ${error.message}`);
  }
  if (sha256(log) !== receipt.logSha256) {
    throw new Error('ci-local gates receipt log hash does not match');
  }
  if (lastLine(log.toString('utf8')) !== PASS_LINE) {
    throw new Error(`ci-local gates receipt log does not end with "${PASS_LINE}"`);
  }
  return receipt;
}

function parseCli(argv) {
  const [command, ...rest] = argv;
  if (!['run', 'check'].includes(command) || rest.length > 0) {
    throw new Error('usage: node scripts/ci-local-gates-receipt.mjs <run|check>');
  }
  return command;
}

async function main() {
  const command = parseCli(process.argv.slice(2));
  const repoRoot = resolveRepoRoot();
  if (command === 'run') {
    await runCiLocalGates({ repoRoot });
    return;
  }
  const receipt = await assertCiLocalGatesReceiptCurrent({ repoRoot });
  process.stdout.write(
    `CI_LOCAL_GATES_RECEIPT CURRENT head=${receipt.head} tree=${receipt.treeDigest}\n`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  main().catch((error) => {
    process.stderr.write(`FAIL: ${error.message}\n`);
    process.exitCode = 1;
  });
}
