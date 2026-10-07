/**
 * Restore rehearsal: the run itself. Two passes over the artifact:
 *
 *   1. integrity  decrypt -> gunzip -> scan (header, trailer, table floor, byte
 *                 floor, digests). Any failure stops here: no target is started.
 *   2. restore    start an isolated target, stream the same bytes into psql,
 *                 classify every diagnostic, then verify content.
 *
 * The receipt is written for every outcome that reached pass 1, and never
 * contains artifact content, credentials or unredacted diagnostics.
 *
 * Interruption and cleanup are fail-loud: a signal latches the supervisor (see
 * restore-rehearsal-runner.mjs), the target's name exists before `docker run`
 * and is removed by name in a finally block, removal is CONFIRMED with
 * `docker ps`, and a container that could not be removed fails the run.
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
  CONTAINER_LABEL,
  createDocker,
  LOCAL_ENDPOINTS,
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
  'trailer-missing',
  'bytes-below-floor',
  'tables-below-floor',
  'artifact-changed',
]);
const ENVIRONMENT_CODES = new Set(['target-start-failed', 'docker-unavailable', 'image-unavailable']);
/** Recorded once, in the cleanup block, from the supervisor's latches. */
const STOP_CODES = new Set(['interrupted', 'timeout']);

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
 * Facts from the integrity scan that fail the artifact before any target
 * exists: pg_dump header, completion trailer, and the two floors of the nightly
 * backup job (a size below the floor or a table count below the floor fails;
 * exactly the floor passes, as in the job's `-lt` tests).
 */
export function integrityFailures(scan, options) {
  const failures = [];
  if (!scan.headerPresent) {
    failures.push({ code: 'header-missing', message: 'no "PostgreSQL database dump" header in the first 20 lines: not a pg_dump artifact' });
  }
  if (!scan.trailerPresent) {
    failures.push({
      code: 'trailer-missing',
      message: 'no "PostgreSQL database dump complete" line in the last 10 lines: the dump is truncated (a killed pg_dump or a full disk)',
    });
  }
  if (scan.gzBytes < options.minBytes) {
    failures.push({ code: 'bytes-below-floor', message: `the compressed dump is ${scan.gzBytes} bytes, below the floor of ${options.minBytes}` });
  }
  if (scan.createTableStatements < options.minTables) {
    failures.push({
      code: 'tables-below-floor',
      message: `${scan.createTableStatements} CREATE TABLE statements, below the floor of ${options.minTables}`,
    });
  }
  return failures;
}

/**
 * The dump contains the plaintext database: it may only be streamed to a daemon
 * the client reports as local, unless the operator accepted a remote one.
 * Returns the endpoint kind for the receipt.
 */
export async function dockerEndpointOrRefuse(docker, { allowRemoteDocker = false } = {}) {
  const kind = await docker.endpointKind();
  if (!LOCAL_ENDPOINTS.includes(kind) && !allowRemoteDocker) {
    throw new RehearsalError(
      'docker-remote',
      `the Docker endpoint is not a local socket, named pipe or loopback address (${kind}): the plaintext dump would be streamed to that daemon. If that daemon is yours and the link is encrypted, pass --allow-remote-docker`,
    );
  }
  return kind;
}

/**
 * Run a rehearsal. Resolves to { exitCode, receipt, message, kept, leftover,
 * interrupted }; `receipt` is null when the environment was unusable (or the run
 * was interrupted) before the artifact was read.
 */
export async function rehearse(options, ctx = {}) {
  const env = ctx.env ?? process.env;
  const now = ctx.now ?? (() => new Date());
  const supervisor = ctx.supervisor ?? new Supervisor();
  const docker = createDocker({ env, supervisor, bin: ctx.dockerBin });
  const receipt = emptyReceipt();
  const fail = (code, message) => receipt.failures.push({ code, message });
  const failOnce = (code, message) => {
    if (!receipt.failures.some((f) => f.code === code)) fail(code, message);
  };
  const clockStart = performance.now();
  const since = (mark) => round3((performance.now() - mark) / 1000);

  receipt.tool.git_head = await gitHead(ctx.toolDir, env);
  receipt.operator = options.operator;
  receipt.host = { platform: os.platform(), arch: os.arch(), node: process.version, docker_server: null, docker_endpoint: null };
  receipt.floors = { min_bytes: options.minBytes, min_tables: options.minTables };
  receipt.artifact.file_name = basename(options.dump);
  receipt.artifact.decrypt = options.decrypt;
  receipt.timeline.started_at = now().toISOString();
  receipt.target.image = options.image;
  receipt.target.parity = options.image === DEFAULTS.image ? 'matches-production-image' : 'non-production-image';

  let imageInfo;
  try {
    receipt.host.docker_server = await docker.serverVersion();
    receipt.host.docker_endpoint = await dockerEndpointOrRefuse(docker, options);
    if (options.decrypt === 'gpg') {
      const probe = await runCommand('gpg', ['--version'], { env: childEnv(env), supervisor }).catch(() => null);
      if (!probe || probe.code !== 0) throw new RehearsalError('docker-unavailable', 'gpg is required for --decrypt gpg but was not found on PATH');
    }
    imageInfo = await docker.imageInfo(options.image, { pull: options.pull });
  } catch (error) {
    if (supervisor.aborted) {
      return { exitCode: EXIT.INTERRUPTED, receipt: null, message: 'interrupted before the artifact was read', interrupted: true, leftover: null, kept: null };
    }
    return { exitCode: EXIT.ENVIRONMENT, receipt: null, message: error.message, interrupted: false, leftover: null, kept: null };
  }
  receipt.target.image_id = imageInfo.id;
  receipt.target.image_repo_digest = imageInfo.repoDigest;
  supervisor.arm(options.timeoutSec);

  let target = null;
  let scan = null;
  let interrupted = false;
  let leftover = null;
  try {
    /* -------------------------- pass 1: integrity -------------------------- */
    const integrityMark = performance.now();
    let first = null;
    try {
      first = openArtifact(options, { env, supervisor });
      scan = await scanGzipStream(first.gz);
      await first.finished;
    } catch (error) {
      scan = null;
      // Only a decryptor failure outranks what the scanner saw; any other
      // rejection of `finished` is the same stream error seen from the other end.
      const finishedError = first ? await first.finished.then(() => null, (e) => e) : null;
      const cause = finishedError?.code === 'decrypt-failed' ? finishedError : error;
      if (STOP_CODES.has(cause.code)) {
        // a signal or the time budget stopped the run: recorded once, below
      } else if (cause.code === 'decrypt-failed') {
        fail('decrypt-failed', 'decryption failed: wrong passphrase or key, a corrupted or tampered file, or a decryptor that could not start');
      } else if (cause.code === 'gzip-invalid') {
        fail(
          'gzip-invalid',
          options.decrypt === 'none'
            ? 'the file is not a complete gzip stream (if it is encrypted, pass --decrypt gpg or --decrypt-with)'
            : 'the decrypted stream is not a complete, valid gzip stream',
        );
      } else fail('integrity-failed', `the artifact could not be read (${cause.code ?? 'error'})`);
    }

    if (scan) {
      receipt.artifact.ciphertext_sha256 = first.ciphertext.digest();
      receipt.artifact.ciphertext_bytes = first.ciphertext.bytes;
      receipt.artifact.gz_bytes = scan.gzBytes;
      receipt.artifact.sql_sha256 = scan.sha256;
      receipt.artifact.sql_bytes = scan.bytes;
      receipt.artifact.header_present = scan.headerPresent;
      receipt.artifact.trailer_present = scan.trailerPresent;
      receipt.artifact.create_table_statements = scan.createTableStatements;
      for (const failure of integrityFailures(scan, options)) fail(failure.code, failure.message);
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
    if (dumpInstant.at && receipt.rpo.observed_seconds === null) {
      fail(
        'rpo-invalid',
        `the dump instant (${dumpInstant.at}, from ${dumpInstant.source}) is later than the assumed loss time (${receipt.rpo.target_time}): check --dump-taken-at, --target-time and the clock; no recovery point is reported`,
      );
    }
    receipt.measured.integrity_seconds = since(integrityMark);
    receipt.timeline.integrity_done_at = now().toISOString();

    /* ---------------------- pass 2: restore and verify ---------------------- */
    if (receipt.failures.length === 0 && !supervisor.stopped) {
      const provisionMark = performance.now();
      // The name exists (and is cleaned up by name) before `docker run` is spawned.
      target = docker.newTarget({ imageEnv: imageInfo.env });
      await docker.startTarget(target, { image: options.image, tmpfsSize: options.tmpfsSize });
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

      // No explicit stop check here on purpose: the first verification query goes
      // through runCommand, whose guard is then the only thing that stops it.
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
    }
  } catch (error) {
    if (STOP_CODES.has(error?.code)) {
      // recorded once, below
    } else if (error instanceof RehearsalError || error instanceof VerifyError) failOnce(error.code, error.message);
    else fail('restore-process-failed', `unexpected failure (${error?.code ?? error?.name ?? 'error'})`);
  } finally {
    /* ------------------------------ cleanup ------------------------------- */
    // From here no signal kills a cleanup command and no time budget applies.
    interrupted = supervisor.aborted;
    const timedOut = supervisor.timedOut;
    supervisor.killAll(); // a decryptor whose consumer never started must not keep the process alive
    supervisor.beginCleanup();
    let removed = true;
    if (target) {
      if (options.keep && !interrupted) {
        removed = false;
        receipt.cleanup.kept_container = target.name;
      } else {
        removed = await docker.remove(target.name);
        if (!removed) leftover = target.name;
      }
    }
    receipt.cleanup.container_removed = removed;
    if (leftover) {
      fail(
        'cleanup-failed',
        `the container ${leftover} could not be confirmed removed and may still hold the restored data in memory: docker rm -f ${leftover} (other leftovers: docker ps -a --filter label=${CONTAINER_LABEL})`,
      );
    }
    if (timedOut) failOnce('timeout', `the run exceeded --timeout-sec ${options.timeoutSec}`);
    if (interrupted) receipt.failures.unshift({ code: 'interrupted', message: 'the run was interrupted by a signal (whether the container is gone: cleanup.container_removed)' });
  }

  receipt.measured.total_seconds = since(clockStart);
  receipt.outcome = receipt.failures.length === 0 ? 'PASS' : 'FAIL';
  return {
    exitCode: interrupted ? EXIT.INTERRUPTED : exitCodeFor(receipt.failures),
    receipt,
    message: null,
    kept: options.keep && target && !interrupted ? target : null,
    leftover,
    interrupted,
  };
}

/** Write the receipt without ever overwriting an existing file. */
export function writeReceipt(path, receipt) {
  writeFileSync(path, `${JSON.stringify(receipt, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
}
