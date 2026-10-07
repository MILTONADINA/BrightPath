/**
 * Restore rehearsal: the run itself. Two passes over the artifact:
 *
 *   1. integrity  decrypt -> gunzip -> scan (header, table floor, byte floor,
 *                 digests). Any failure stops here: no target is started.
 *   2. restore    start an isolated target, stream the same bytes into psql,
 *                 classify every diagnostic, then verify content.
 *
 * The receipt is written for every outcome that reached pass 1, and never
 * contains artifact content, credentials or unredacted diagnostics.
 */
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import { basename } from 'node:path';
import { performance } from 'node:perf_hooks';
import {
  classifyErrors,
  computeRpo,
  DEFAULTS,
  emptyReceipt,
  EXIT,
  resolveDumpInstant,
  scanGzipStream,
} from './restore-rehearsal-core.mjs';
import {
  childEnv,
  createDocker,
  openArtifact,
  RehearsalError,
  runCommand,
  sqlStream,
  Supervisor,
} from './restore-rehearsal-runner.mjs';
import { VerifyError, verifyTarget } from './restore-rehearsal-verify.mjs';

const INTEGRITY_CODES = new Set([
  'decrypt-failed',
  'gzip-invalid',
  'integrity-failed',
  'header-missing',
  'bytes-below-floor',
  'tables-below-floor',
  'artifact-changed',
]);
const ENVIRONMENT_CODES = new Set(['target-start-failed', 'docker-unavailable', 'image-unavailable']);

const round3 = (n) => Math.round(n * 1000) / 1000;

async function gitHead(dir, env) {
  if (!dir) return null;
  try {
    const result = await runCommand('git', ['-C', dir, 'rev-parse', 'HEAD'], { env: childEnv(env) });
    const head = result.stdout.trim();
    return result.code === 0 && /^[0-9a-f]{40}$/.test(head) ? head : null;
  } catch {
    return null;
  }
}

function exitCodeFor(failures) {
  if (failures.length === 0) return EXIT.PASS;
  if (failures.some((f) => INTEGRITY_CODES.has(f.code))) return EXIT.INTEGRITY;
  if (failures.some((f) => ENVIRONMENT_CODES.has(f.code))) return EXIT.ENVIRONMENT;
  return EXIT.FAIL;
}

/**
 * Run a rehearsal. Resolves to { exitCode, receipt, message }; `receipt` is
 * null when the environment was unusable before the artifact was read.
 */
export async function rehearse(options, ctx = {}) {
  const env = ctx.env ?? process.env;
  const now = ctx.now ?? (() => new Date());
  const supervisor = ctx.supervisor ?? new Supervisor();
  const docker = createDocker({ env, supervisor, bin: ctx.dockerBin });
  const receipt = emptyReceipt();
  const fail = (code, message) => receipt.failures.push({ code, message });
  const clockStart = performance.now();
  const since = (mark) => round3((performance.now() - mark) / 1000);

  receipt.tool.git_head = await gitHead(ctx.toolDir, env);
  receipt.operator = options.operator;
  receipt.host = { platform: os.platform(), arch: os.arch(), node: process.version, docker_server: null };
  receipt.floors = { min_bytes: options.minBytes, min_tables: options.minTables };
  receipt.artifact.file_name = basename(options.dump);
  receipt.artifact.decrypt = options.decrypt;
  receipt.timeline.started_at = now().toISOString();
  receipt.target.image = options.image;
  receipt.target.parity = options.image === DEFAULTS.image ? 'matches-production-image' : 'non-production-image';

  let imageInfo;
  try {
    receipt.host.docker_server = await docker.serverVersion();
    if (options.decrypt === 'gpg') {
      const probe = await runCommand('gpg', ['--version'], { env: childEnv(env) }).catch(() => null);
      if (!probe || probe.code !== 0) throw new RehearsalError('docker-unavailable', 'gpg is required for --decrypt gpg but was not found on PATH');
    }
    imageInfo = await docker.imageInfo(options.image, { pull: options.pull });
  } catch (error) {
    return { exitCode: EXIT.ENVIRONMENT, receipt: null, message: error.message };
  }
  receipt.target.image_id = imageInfo.id;
  receipt.target.image_repo_digest = imageInfo.repoDigest;
  supervisor.arm(options.timeoutSec);

  /* ---------------------------- pass 1: integrity --------------------------- */
  const integrityMark = performance.now();
  let scan = null;
  const first = openArtifact(options, { env, supervisor });
  try {
    scan = await scanGzipStream(first.gz);
    await first.finished;
  } catch (error) {
    // Only a decryptor failure outranks what the scanner saw; any other
    // rejection of `finished` is the same stream error seen from the other end.
    const finishedError = await first.finished.then(() => null, (e) => e);
    const cause = finishedError?.code === 'decrypt-failed' ? finishedError : error;
    if (cause.code === 'decrypt-failed') {
      fail('decrypt-failed', 'decryption failed: wrong passphrase or key, a corrupted or tampered file, or a decryptor that could not start');
    } else if (cause.code === 'gzip-invalid') {
      fail(
        'gzip-invalid',
        options.decrypt === 'none'
          ? 'the file is not a complete gzip stream (if it is encrypted, pass --decrypt gpg or --decrypt-with)'
          : 'the decrypted stream is not a complete, valid gzip stream',
      );
    } else fail('integrity-failed', `the artifact could not be read (${cause.code ?? 'error'})`);
    scan = null;
  }

  if (scan) {
    receipt.artifact.ciphertext_sha256 = first.ciphertext.digest();
    receipt.artifact.ciphertext_bytes = first.ciphertext.bytes;
    receipt.artifact.gz_bytes = scan.gzBytes;
    receipt.artifact.sql_sha256 = scan.sha256;
    receipt.artifact.sql_bytes = scan.bytes;
    receipt.artifact.header_present = scan.headerPresent;
    receipt.artifact.create_table_statements = scan.createTableStatements;
    if (!scan.headerPresent) fail('header-missing', 'no "PostgreSQL database dump" header in the first 20 lines: not a pg_dump artifact');
    if (scan.gzBytes < options.minBytes) fail('bytes-below-floor', `the compressed dump is ${scan.gzBytes} bytes, below the floor of ${options.minBytes}`);
    if (scan.createTableStatements < options.minTables) {
      fail('tables-below-floor', `${scan.createTableStatements} CREATE TABLE statements, below the floor of ${options.minTables}`);
    }
  }
  const dumpInstant = resolveDumpInstant({
    argument: options.dumpTakenAt,
    marker: scan?.startedAtMarker ?? null,
    fileName: receipt.artifact.file_name,
  });
  receipt.artifact.dump_at = dumpInstant.at;
  receipt.artifact.dump_at_source = dumpInstant.source;
  receipt.rpo = computeRpo({
    dumpAt: dumpInstant.at,
    targetTime: options.targetTime ?? now().toISOString(),
  });
  receipt.measured.integrity_seconds = since(integrityMark);
  receipt.timeline.integrity_done_at = now().toISOString();

  /* ------------------------ pass 2: restore and verify ----------------------- */
  let target = null;
  if (receipt.failures.length === 0) {
    try {
      const provisionMark = performance.now();
      target = await docker.startTarget({ image: options.image, tmpfsSize: options.tmpfsSize, imageEnv: imageInfo.env });
      await docker.waitReady(target, 120);
      receipt.target.server_version = await docker.query(target, 'server_version', 'SHOW server_version');
      receipt.timeline.target_ready_at = now().toISOString();
      receipt.measured.provision_seconds = since(provisionMark);

      const restoreMark = performance.now();
      const second = openArtifact(options, { env, supervisor });
      const sql = sqlStream(second.gz);
      const restored = await docker.restore(target, sql);
      const secondFailure = await second.finished.then(() => null, (e) => e);
      receipt.measured.restore_seconds = since(restoreMark);
      receipt.timeline.restore_done_at = now().toISOString();

      const streamCode =
        restored.streamError?.code ?? (secondFailure?.code === 'decrypt-failed' ? 'decrypt-failed' : null);
      if (streamCode === 'decrypt-failed') fail('decrypt-failed', 'decryption failed during the restore pass');
      else if (streamCode === 'gzip-invalid' || restored.streamError?.code?.startsWith?.('Z_')) {
        fail('gzip-invalid', 'the stream became invalid during the restore pass');
      } else if (restored.streamError) fail('restore-process-failed', 'the SQL stream into psql was interrupted');
      if (second.ciphertext.digest() !== receipt.artifact.ciphertext_sha256 || sql.digest() !== receipt.artifact.sql_sha256) {
        fail('artifact-changed', 'the artifact differs between the integrity pass and the restore pass');
      }
      if (restored.connectionFailure || (restored.code !== 0 && !restored.streamError)) {
        fail('restore-process-failed', `psql exited with status ${restored.code}`);
      }
      const classes = classifyErrors(restored.templates, options.acceptErrors);
      receipt.restore = {
        psql_exit_code: restored.code,
        errors_total: restored.errorsTotal,
        error_classes: classes,
        unexpected_error_count: classes.filter((c) => c.disposition === 'unexpected').reduce((sum, c) => sum + c.count, 0),
      };
      if (receipt.restore.unexpected_error_count > 0) {
        const ids = classes.filter((c) => c.disposition === 'unexpected').map((c) => c.id);
        fail(
          'restore-errors-unexpected',
          `${receipt.restore.unexpected_error_count} diagnostic(s) in ${ids.length} unaccepted class(es): ${ids.join(', ')} (review the redacted classes, then --accept-error each justified one)`,
        );
      }

      const verifyMark = performance.now();
      const verified = await verifyTarget((name, query) => docker.query(target, name, query), {
        schemas: options.schemas,
        sentinels: options.sentinels,
        expectedCounts: options.expectedCounts ?? {},
        requireRls: options.requireRls,
        createTableStatements: scan.createTableStatements,
      });
      receipt.verification = verified.verification;
      for (const failure of verified.failures) receipt.failures.push(failure);
      receipt.measured.verify_seconds = since(verifyMark);
      receipt.timeline.verify_done_at = now().toISOString();
    } catch (error) {
      if (error instanceof RehearsalError || error instanceof VerifyError) fail(error.code, error.message);
      else fail('restore-process-failed', `unexpected failure (${error?.code ?? error?.name ?? 'error'})`);
    }
  }
  supervisor.disarm();
  if (supervisor.timedOut) fail('timeout', `the run exceeded --timeout-sec ${options.timeoutSec}`);

  let removed = true;
  if (target) {
    if (options.keep) {
      removed = false;
      receipt.cleanup.kept_container = target.name;
    } else removed = await docker.remove(target.name);
  }
  receipt.cleanup.container_removed = removed;
  receipt.measured.total_seconds = since(clockStart);
  receipt.outcome = receipt.failures.length === 0 ? 'PASS' : 'FAIL';
  return { exitCode: exitCodeFor(receipt.failures), receipt, message: null, kept: options.keep ? target : null };
}

/** Write the receipt without ever overwriting an existing file. */
export function writeReceipt(path, receipt) {
  writeFileSync(path, `${JSON.stringify(receipt, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
}

