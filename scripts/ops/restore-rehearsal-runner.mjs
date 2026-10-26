/**
 * Restore rehearsal: process orchestration (docker, gpg, decrypt filters).
 *
 * Isolation properties (each has a test in restore-rehearsal.test.mjs):
 *   - the target container has no network (`--network none`), publishes no
 *     port, mounts no host path and keeps its data directory on tmpfs;
 *   - child processes receive an allowlisted environment, never the caller's
 *     DATABASE_URL, PG*, SUPABASE_*, cloud or token variables;
 *   - passphrases travel over an inherited pipe (fd 3), never argv or files;
 *   - the target password is random, travels only in the docker CLI's
 *     environment by name, and dies with the container;
 *   - the container is removed in a finally block and on SIGINT/SIGTERM: a
 *     signal latches the supervisor, which kills every child alive and refuses
 *     every later spawn (cleanup commands excepted), and the target's name is
 *     chosen BEFORE `docker run`, so even a killed docker client leaves a name
 *     to remove;
 *   - the dump is only streamed to a Docker endpoint that is a local socket,
 *     named pipe or loopback address, unless the operator says otherwise.
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { PassThrough } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';
import { HashingCounter, redactDiagnostic } from './restore-rehearsal-core.mjs';

export const CONTAINER_PREFIX = 'bp-restore-rehearsal-';
export const CONTAINER_LABEL = 'bp.restore-rehearsal=1';

export class RehearsalError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/**
 * The only caller variables a child process ever receives. The same list is
 * printed in docs/ops/BACKUP_AND_RESTORE.md (6.1) and in the proposed
 * restore-rehearsal clause (docs/ops/pending-bound-edits/INV-VERIFY-060.proposed.md;
 * it has no heading in the spec until the signed maintenance transaction lands
 * it, and its id is renumbered if taken). The suite is traced under
 * INV-VERIFY-062. A test fails when the lists drift apart.
 */
export const ENV_ALLOWLIST = Object.freeze([
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'LANG',
  'LC_ALL',
  'LC_CTYPE',
  'TMPDIR',
  'TERM',
  'DOCKER_HOST',
  'DOCKER_CONTEXT',
  'DOCKER_CONFIG',
  'XDG_RUNTIME_DIR',
  'XDG_CONFIG_HOME',
  'GNUPGHOME',
  'GPG_TTY',
]);

/** The only environment a child process ever sees (plus explicit extras). */
export function childEnv(source = process.env, extra = {}) {
  const env = {};
  for (const name of ENV_ALLOWLIST) if (source[name] !== undefined) env[name] = source[name];
  return { ...env, ...extra };
}

/**
 * Tracks live children so a timeout or a signal can stop them all, and latches
 * the fact that it did: `stopped` stays true, and every later spawn (except a
 * cleanup command) is refused, so a signal can never be "absorbed" by a loop
 * that simply starts the next child.
 */
export class Supervisor {
  constructor() {
    this.children = new Set();
    this.timedOut = false;
    this.aborted = false;
    this.cleaning = false;
    this.lateSignals = 0;
    this.timer = null;
  }

  get stopped() {
    return this.timedOut || this.aborted;
  }

  track(child) {
    this.children.add(child);
    child.once('close', () => this.children.delete(child));
    return child;
  }

  killAll() {
    for (const child of this.children) child.kill('SIGKILL');
  }

  /** A signal arrived. Returns false when the run is already cleaning up. */
  abort() {
    if (this.cleaning) {
      this.lateSignals += 1;
      return false;
    }
    this.aborted = true;
    this.killAll();
    return true;
  }

  /** From here only cleanup commands run and no signal kills them. */
  beginCleanup() {
    this.cleaning = true;
    this.disarm();
  }

  arm(seconds) {
    this.timer = setTimeout(() => {
      if (this.cleaning) return;
      this.timedOut = true;
      this.killAll();
    }, seconds * 1000);
    this.timer.unref();
  }

  disarm() {
    if (this.timer) clearTimeout(this.timer);
  }
}

/** Refuse to start more work once the run was interrupted or ran out of time. */
export function stopIfStopped(supervisor) {
  if (supervisor?.aborted) throw new RehearsalError('interrupted', 'the run was interrupted by a signal');
  if (supervisor?.timedOut) throw new RehearsalError('timeout', 'the run exceeded its time budget');
}

/**
 * Run a command to completion with bounded output capture. `cleanup: true`
 * marks a cleanup command: it is neither refused after a signal nor tracked
 * (so a second signal cannot kill it), and `timeoutMs` bounds it instead.
 */
export function runCommand(command, args, { env, input, supervisor, maxBytes = 1 << 20, cleanup = false, timeoutMs } = {}) {
  return new Promise((resolve, reject) => {
    if (!cleanup) {
      try {
        stopIfStopped(supervisor);
      } catch (error) {
        reject(error);
        return;
      }
    }
    const child = spawn(command, args, { env, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] });
    if (!cleanup) supervisor?.track(child);
    const timer = timeoutMs ? setTimeout(() => child.kill('SIGKILL'), timeoutMs) : null;
    const chunks = { out: [], err: [] };
    const sizes = { out: 0, err: 0 };
    let truncated = false;
    const collect = (kind) => (chunk) => {
      if (sizes[kind] < maxBytes) {
        chunks[kind].push(chunk);
        sizes[kind] += chunk.length;
      } else truncated = true;
    };
    child.stdout.on('data', collect('out'));
    child.stderr.on('data', collect('err'));
    child.once('error', (error) => {
      if (timer) clearTimeout(timer);
      reject(error);
    });
    child.once('close', (code, signal) => {
      if (timer) clearTimeout(timer);
      resolve({
        code,
        signal,
        stdout: Buffer.concat(chunks.out).toString('utf8'),
        stderr: Buffer.concat(chunks.err).toString('utf8'),
        truncated,
      });
    });
    if (input !== undefined) child.stdin.end(input);
  });
}

/* -------------------------------------------------------------------------- */
/* Docker                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Where does the Docker client send the dump? Classified from the endpoint the
 * client reports (`docker context inspect`, which honours DOCKER_HOST and
 * DOCKER_CONTEXT), never recorded as an address:
 *   local-socket   unix://...           local-pipe     npipe://...
 *   loopback-tcp   tcp://localhost, 127.0.0.1 or [::1]
 *   remote         any other tcp://, ssh://, http(s)://
 *   unknown        anything else, or the client could not say
 * A local socket can still be forwarded to another machine (ssh -L); the client
 * cannot see that, which is why this is a guard against the common mistake and
 * not a proof of locality.
 */
export function classifyDockerEndpoint(host) {
  const text = String(host ?? '').trim();
  if (/^unix:\/\//i.test(text)) return 'local-socket';
  if (/^npipe:\/\//i.test(text)) return 'local-pipe';
  const tcp = /^tcp:\/\/(\[[0-9a-f:]+\]|[^/:@\s]+)(?::\d{1,5})?\/?$/i.exec(text);
  if (tcp && ['localhost', '127.0.0.1', '[::1]'].includes(tcp[1].toLowerCase())) return 'loopback-tcp';
  if (/^(?:tcp|ssh|https?):\/\//i.test(text)) return 'remote';
  return 'unknown';
}

export const LOCAL_ENDPOINTS = Object.freeze(['local-socket', 'local-pipe', 'loopback-tcp']);

export function createDocker({ env = process.env, bin = 'docker', supervisor } = {}) {
  const base = childEnv(env);
  const run = (args, extraEnv = {}, options = {}) =>
    runCommand(bin, args, { env: { ...base, ...extraEnv }, supervisor, ...options });

  return {
    bin,
    base,
    supervisor,
    async serverVersion() {
      const result = await run(['version', '--format', '{{.Server.Version}}']).catch(() => null);
      if (!result || result.code !== 0 || !result.stdout.trim()) {
        throw new RehearsalError('docker-unavailable', 'Docker daemon is not reachable (macOS: open -a Docker, then retry)');
      }
      return result.stdout.trim();
    },
    /** Kind of endpoint the client talks to (see classifyDockerEndpoint). */
    async endpointKind() {
      const result = await run(['context', 'inspect', '--format', '{{(index .Endpoints "docker").Host}}']).catch((error) => {
        if (error instanceof RehearsalError) throw error;
        return null;
      });
      if (!result || result.code !== 0) return 'unknown';
      return classifyDockerEndpoint(result.stdout);
    },
    async imageInfo(image, { pull }) {
      let result = await run(['image', 'inspect', image]);
      if (result.code !== 0 && pull) {
        const pulled = await run(['pull', image]);
        if (pulled.code !== 0) throw new RehearsalError('image-unavailable', `docker pull failed for ${image}`);
        result = await run(['image', 'inspect', image]);
      }
      if (result.code !== 0) {
        throw new RehearsalError(
          'image-unavailable',
          `image ${image} is not present locally; pull it yourself or pass --pull`,
        );
      }
      try {
        const [info] = JSON.parse(result.stdout);
        return {
          id: info.Id ?? null,
          repoDigest: (info.RepoDigests ?? [])[0] ?? null,
          env: info.Config?.Env ?? [],
        };
      } catch {
        throw new RehearsalError('image-unavailable', `could not read the metadata of ${image}`);
      }
    },
    /**
     * Choose the target's name, user and password WITHOUT starting anything.
     * Callers keep the result before `startTarget`, so a docker client that is
     * killed after the daemon created the container still leaves a name to
     * remove.
     */
    newTarget({ imageEnv }) {
      const name = `${CONTAINER_PREFIX}${randomBytes(4).toString('hex')}`;
      const password = randomBytes(18).toString('base64url');
      const declared = imageEnv.find((entry) => entry.startsWith('POSTGRES_USER='));
      const user = declared ? declared.slice('POSTGRES_USER='.length) : 'postgres';
      return { name, user, password };
    },
    async startTarget(target, { image, tmpfsSize }) {
      const result = await run(
        [
          'run',
          '-d',
          '--rm',
          '--name',
          target.name,
          '--network',
          'none',
          '--label',
          CONTAINER_LABEL,
          '--tmpfs',
          `/var/lib/postgresql/data:rw,size=${tmpfsSize}`,
          '--shm-size',
          '256m',
          '-e',
          'POSTGRES_PASSWORD',
          image,
        ],
        { POSTGRES_PASSWORD: target.password },
      );
      if (result.code !== 0) throw new RehearsalError('target-start-failed', 'docker run failed for the target container');
      return target;
    },
    psqlExecArgs(target, { interactive = false } = {}) {
      return [
        'exec',
        ...(interactive ? ['-i'] : []),
        '-e',
        'PGPASSWORD',
        target.name,
        'psql',
        '-h',
        '127.0.0.1',
        '-U',
        target.user,
        '-d',
        'postgres',
        '-X',
      ];
    },
    /** Run one named query; the name is also a SQL comment for traceability. */
    async query(target, name, sql) {
      const result = await run(
        [...this.psqlExecArgs(target), '-q', '-At', '-c', `/* q:${name} */ ${sql}`],
        { PGPASSWORD: target.password },
      );
      if (result.code !== 0) throw new RehearsalError('verify-query-failed', `query ${name} failed`);
      return result.stdout.trim();
    },
    async waitReady(target, seconds) {
      const deadline = Date.now() + seconds * 1000;
      while (Date.now() < deadline) {
        stopIfStopped(supervisor);
        const result = await run(
          [...this.psqlExecArgs(target), '-q', '-At', '-c', '/* q:ready */ select 1'],
          { PGPASSWORD: target.password },
        ).catch((error) => {
          if (error instanceof RehearsalError) throw error;
          return null;
        });
        // A probe killed by a signal or by the time budget is not "not ready yet".
        stopIfStopped(supervisor);
        if (result?.code === 0 && result.stdout.trim() === '1') return;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      throw new RehearsalError('target-start-failed', 'the target did not accept connections in time');
    },
    /**
     * Stream `source` (decompressed SQL) into psql. stdout is discarded inside
     * the container (-o /dev/null); stderr is reduced to redacted classes.
     */
    async restore(target, source) {
      const args = [
        ...this.psqlExecArgs(target, { interactive: true }),
        '-q',
        '-v',
        'ON_ERROR_STOP=0',
        '-v',
        'VERBOSITY=terse',
        '-v',
        'SHOW_CONTEXT=never',
        '-o',
        '/dev/null',
      ];
      stopIfStopped(supervisor);
      const child = spawn(bin, args, {
        env: { ...base, PGPASSWORD: target.password },
        stdio: ['pipe', 'ignore', 'pipe'],
      });
      supervisor?.track(child);
      const templates = new Map();
      let errorsTotal = 0;
      let connectionFailure = false;
      let carry = '';
      const onLine = (line) => {
        const template = redactDiagnostic(line);
        if (template) {
          errorsTotal += 1;
          templates.set(template, (templates.get(template) ?? 0) + 1);
        } else if (/^psql: error:/.test(line)) connectionFailure = true;
      };
      child.stderr.setEncoding('utf8');
      child.stderr.on('data', (text) => {
        const parts = (carry + text).split('\n');
        carry = parts.pop() ?? '';
        for (const line of parts) onLine(line);
      });
      const exited = new Promise((resolve, reject) => {
        child.once('error', reject);
        child.once('close', (code) => {
          if (carry) onLine(carry);
          resolve(code);
        });
      });
      let streamError = null;
      try {
        await pipeline(source, child.stdin);
      } catch (error) {
        streamError = error;
        child.stdin.destroy();
      }
      const code = await exited;
      return { code, errorsTotal, templates, connectionFailure, streamError };
    },
    /**
     * pg_dump of the target with the exact flags of the nightly workflow, used
     * only to build synthetic artifacts for --selftest and the tests.
     */
    dump(target) {
      stopIfStopped(supervisor);
      const child = spawn(
        bin,
        [
          'exec',
          '-e',
          'PGPASSWORD',
          target.name,
          'pg_dump',
          '-h',
          '127.0.0.1',
          '-U',
          target.user,
          '-d',
          'postgres',
          '--no-owner',
          '--no-privileges',
          '--clean',
          '--if-exists',
          '--format=plain',
        ],
        { env: { ...base, PGPASSWORD: target.password }, stdio: ['ignore', 'pipe', 'ignore'] },
      );
      supervisor?.track(child);
      const exited = new Promise((resolve, reject) => {
        child.once('error', reject);
        child.once('close', resolve);
      });
      return { stream: child.stdout, exited };
    },
    /**
     * Remove the container by its exact name and CONFIRM it is gone: `docker rm
     * -f`, then `docker ps -a` must list nothing for that name (retried, because
     * a removal can still be in progress). Never trusts the exit status alone,
     * never removes by label (a label would also catch a --keep container of an
     * earlier run), and is not stopped by a signal or by the time budget.
     */
    async remove(name) {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        await run(['rm', '-f', name], {}, { cleanup: true, timeoutMs: 60_000 }).catch(() => null);
        const listed = await run(['ps', '-a', '--filter', `name=^/${name}$`, '-q'], {}, { cleanup: true, timeoutMs: 30_000 }).catch(
          () => null,
        );
        if (listed !== null && listed.code === 0 && listed.stdout.trim() === '') return true;
        if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 500));
      }
      return false;
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Artifact streams (decrypt, hash)                                            */
/* -------------------------------------------------------------------------- */

function gpgArgs(passphraseEnv) {
  return passphraseEnv
    ? ['--batch', '--quiet', '--no-tty', '--pinentry-mode', 'loopback', '--passphrase-fd', '3', '--decrypt']
    : ['--quiet', '--decrypt'];
}

/**
 * Open the artifact and return { gz, ciphertext, finished }:
 *   gz          Readable of the gzip bytes (after decryption);
 *   ciphertext  HashingCounter over the file exactly as stored;
 *   finished    resolves when the decryptor exited 0, rejects with a
 *               RehearsalError('decrypt-failed') otherwise.
 * A decryptor failure destroys `gz` with that error so the consumer reports
 * decrypt-failed instead of a misleading truncated-gzip error.
 */
export function openArtifact(options, { env = process.env, supervisor } = {}) {
  stopIfStopped(supervisor);
  const ciphertext = new HashingCounter();
  const file = createReadStream(options.dump);
  if (options.decrypt === 'none') {
    const finished = pipeline(file, ciphertext).then(() => undefined);
    finished.catch(() => undefined);
    return { gz: ciphertext, ciphertext, finished };
  }

  let command;
  let args;
  let passphrase = null;
  if (options.decrypt === 'gpg') {
    command = 'gpg';
    args = gpgArgs(options.passphraseEnv);
    if (options.passphraseEnv) passphrase = env[options.passphraseEnv];
  } else {
    [command, ...args] = options.filterArgv;
  }
  const child = spawn(command, args, {
    env: childEnv(env),
    stdio: ['pipe', 'pipe', 'ignore', ...(passphrase ? ['pipe'] : [])],
  });
  supervisor?.track(child);
  const gz = new PassThrough();
  let spawnError = null;
  child.once('error', (error) => {
    spawnError = error;
  });
  if (passphrase) child.stdio[3].end(`${passphrase}\n`);
  child.stdout.pipe(gz, { end: false });
  // A consumer that stops early (invalid gzip) must not leave the decryptor
  // blocked on a full pipe: drain it so its real exit status is observed.
  gz.once('close', () => {
    child.stdout.unpipe(gz);
    child.stdout.resume();
  });
  child.stdin.on('error', () => undefined); // an early decryptor exit closes the pipe
  const finished = new Promise((resolve, reject) => {
    child.once('close', (code) => {
      if (spawnError || code !== 0) {
        const why = spawnError ? `could not start ${command}` : `${command} exited with status ${code}`;
        const failure = new RehearsalError('decrypt-failed', why);
        gz.destroy(failure);
        reject(failure);
      } else {
        gz.end();
        resolve();
      }
    });
  });
  finished.catch(() => undefined);
  pipeline(file, ciphertext, child.stdin).catch(() => undefined);
  return { gz, ciphertext, finished };
}

/** Decompress `gz` and count/hash the SQL; returns the hashing counter. */
export function sqlStream(gz) {
  const sql = new HashingCounter();
  const gunzip = createGunzip();
  gz.on('error', (error) => gunzip.destroy(error));
  gunzip.pipe(sql);
  gz.pipe(gunzip);
  gunzip.on('error', (error) => sql.destroy(error));
  return sql;
}
