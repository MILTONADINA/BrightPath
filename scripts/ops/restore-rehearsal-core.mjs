/**
 * Restore rehearsal: pure, dependency-free core (argument parsing, dump
 * scanning, diagnostic redaction, error classification, RPO arithmetic and the
 * receipt contract). Nothing here starts a process or touches the network.
 *
 * Governing requirements: BP-GLOBAL-AC-010 (backup/restore rehearsed against the
 * actual topology), BP-GLOBAL-AC-011 (signals without personal data),
 * BP-OPS-READINESS-001 (RTO/RPO). Operator documentation:
 * docs/ops/BACKUP_AND_RESTORE.md.
 */
import { createHash } from 'node:crypto';
import { Transform, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';

export const TOOL = Object.freeze({ name: 'restore-rehearsal', version: '1.1.0' });
export const RECEIPT_SCHEMA = 'brightpath.restore-rehearsal.receipt/v1';

/**
 * Defaults. The two floors are the production values of the "Verify backup
 * integrity" step in .github/workflows/backup-database.yml (100 KiB compressed,
 * 100 CREATE TABLE statements); a rehearsal that is easier to pass than the
 * nightly job would prove less than the job claims.
 */
export const DEFAULTS = Object.freeze({
  image: 'public.ecr.aws/supabase/postgres:17.6.1.054',
  minBytes: 102400,
  minTables: 100,
  tmpfsSize: '4g',
  timeoutSec: 1800,
  schemas: Object.freeze(['public']),
});

export const EXIT = Object.freeze({
  PASS: 0,
  FAIL: 1,
  USAGE: 2,
  ENVIRONMENT: 3,
  INTEGRITY: 4,
  INTERRUPTED: 130,
});

const IDENT = /^[a-z_][a-z0-9_]{0,62}$/;
const ENV_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
const IMAGE_REF = /^[A-Za-z0-9][A-Za-z0-9._/:@-]{0,255}$/;
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

const BOOLEAN_FLAGS = new Map([
  ['--pull', 'pull'],
  ['--keep', 'keep'],
  ['--allow-remote-docker', 'allowRemoteDocker'],
  ['--require-rls', 'requireRls'],
  ['--json', 'json'],
  ['--selftest', 'selftest'],
  ['--help', 'help'],
  ['--decrypt-with', 'decryptWith'],
  ['--print-receipt-fields', 'printReceiptFields'],
]);
const VALUE_FLAGS = new Map([
  ['--dump', 'dump'],
  ['--decrypt', 'decrypt'],
  ['--passphrase-env', 'passphraseEnv'],
  ['--image', 'image'],
  ['--tmpfs-size', 'tmpfsSize'],
  ['--min-bytes', 'minBytes'],
  ['--min-tables', 'minTables'],
  ['--sentinel', 'sentinel'],
  ['--expect-counts', 'expectCounts'],
  ['--schema', 'schema'],
  ['--accept-error', 'acceptError'],
  ['--dump-taken-at', 'dumpTakenAt'],
  ['--target-time', 'targetTime'],
  ['--receipt', 'receipt'],
  ['--operator', 'operator'],
  ['--timeout-sec', 'timeoutSec'],
]);

export const USAGE = `restore-rehearsal ${TOOL.version}

Restore a BrightPath database dump into an isolated, throwaway local container
and write a redacted receipt. Never connects to any database but the container
it starts (no network, no published ports, no bind mounts).

  node scripts/ops/restore-rehearsal.mjs --dump <file> [options]
  node scripts/ops/restore-rehearsal.mjs --selftest [options]

Artifact:
  --dump <path>                 .sql.gz, or a gpg-encrypted .sql.gz (.gpg/.pgp)
  --decrypt none|gpg            default: gpg for .gpg/.pgp, otherwise none
  --passphrase-env <NAME>       gpg symmetric: NAME of an env var holding the
                                passphrase (never the passphrase itself)
  --decrypt-with -- <cmd...>    run <cmd...> as the decryption filter (the
                                encrypted file on stdin, gzip on stdout), e.g.
                                -- age -d -i /path/to/identity.txt
Target:
  --image <ref>                 default ${DEFAULTS.image}
  --pull                        allow 'docker pull' when the image is missing
  --tmpfs-size <n[kmg]>         data directory size (default ${DEFAULTS.tmpfsSize}, RAM backed)
  --keep                        leave the container running; you must remove it
                                (ignored when the run is interrupted: the container is removed)
  --allow-remote-docker         proceed although the Docker endpoint is not a local socket,
                                named pipe or loopback address; the PLAINTEXT dump is then
                                streamed to that daemon (default: refuse, exit 3)
Floors (production values of the nightly workflow):
  --min-bytes <n>               compressed dump floor (default ${DEFAULTS.minBytes})
  --min-tables <n>              CREATE TABLE statements (default ${DEFAULTS.minTables})
Verification:
  --sentinel <table[:minRows]>  repeatable; table must exist with >= minRows (default 1)
  --expect-counts <file.json>   {"schema.table": exactRowCount}
  --schema <name>               repeatable (default public)
  --require-rls                 fail if a base table in --schema lacks row level security
  --accept-error "<regex>::<justification>"
                                repeatable; accept a redacted error class (recorded)
Time (RPO):
  --dump-taken-at <ISO instant> else the in-dump marker, else the file-name date
  --target-time <ISO instant>   the assumed instant of loss (default: now)
Output:
  --receipt <path>              default ./restore-rehearsal-receipt-<UTC>.json (never overwritten)
  --operator <label>            recorded as given; use a handle, not personal data
  --timeout-sec <n>             whole-run budget (default ${DEFAULTS.timeoutSec})
  --json                        print the receipt to stdout
  --print-receipt-fields        print the receipt contract and exit

Exit codes: 0 pass, 1 rehearsal failed, 2 usage, 3 environment, 4 artifact integrity,
130 interrupted by SIGINT or SIGTERM (the container is removed first).
`;

function badValue(flag, why) {
  return `${flag}: ${why}`;
}

function parseInstant(flag, value, errors) {
  if (!ISO_INSTANT.test(value) || Number.isNaN(Date.parse(value))) {
    errors.push(badValue(flag, 'expected an ISO 8601 instant with a zone, e.g. 2026-09-11T02:16:33Z'));
    return null;
  }
  return new Date(value).toISOString();
}

function parseIntFlag(flag, value, min, max, errors) {
  if (!/^\d{1,12}$/.test(value)) {
    errors.push(badValue(flag, 'expected a non-negative integer'));
    return null;
  }
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < min || n > max) {
    errors.push(badValue(flag, `expected an integer between ${min} and ${max}`));
    return null;
  }
  return n;
}

export function parseTableRef(text) {
  const match = /^(?:([a-z_][a-z0-9_]{0,62})\.)?([a-z_][a-z0-9_]{0,62})$/.exec(text);
  if (!match) return null;
  return { schema: match[1] ?? 'public', table: match[2] };
}

/**
 * Parse argv. Returns { ok: true, options } or { ok: false, errors }.
 * `env` is only consulted to prove a named passphrase variable exists; its
 * value is never read here.
 */
export function parseArgs(argv, env = {}) {
  const errors = [];
  const separator = argv.indexOf('--');
  const flagArgv = separator === -1 ? argv : argv.slice(0, separator);
  const filterArgv = separator === -1 ? null : argv.slice(separator + 1);
  const raw = { sentinel: [], schema: [], acceptError: [] };
  const seen = new Set();

  for (let i = 0; i < flagArgv.length; i += 1) {
    const token = flagArgv[i];
    const eq = token.startsWith('--') ? token.indexOf('=') : -1;
    const name = eq === -1 ? token : token.slice(0, eq);
    if (BOOLEAN_FLAGS.has(name)) {
      if (eq !== -1) errors.push(badValue(name, 'takes no value'));
      raw[BOOLEAN_FLAGS.get(name)] = true;
      continue;
    }
    if (!VALUE_FLAGS.has(name)) {
      errors.push(
        /^--[a-z][a-z-]{0,40}$/.test(name) ? `unknown flag: ${name}` : `unexpected argument at position ${i + 1}`,
      );
      continue;
    }
    const key = VALUE_FLAGS.get(name);
    let value;
    if (eq !== -1) value = token.slice(eq + 1);
    else {
      i += 1;
      value = flagArgv[i];
    }
    if (value === undefined || value === '') {
      errors.push(badValue(name, 'requires a value'));
      continue;
    }
    if (Array.isArray(raw[key])) raw[key].push(value);
    else {
      if (seen.has(key)) errors.push(badValue(name, 'given more than once'));
      seen.add(key);
      raw[key] = value;
    }
  }

  const options = {
    dump: null,
    decrypt: 'none',
    filterArgv: null,
    passphraseEnv: null,
    image: DEFAULTS.image,
    pull: Boolean(raw.pull),
    tmpfsSize: DEFAULTS.tmpfsSize,
    keep: Boolean(raw.keep),
    allowRemoteDocker: Boolean(raw.allowRemoteDocker),
    minBytes: DEFAULTS.minBytes,
    minTables: DEFAULTS.minTables,
    sentinels: [],
    expectCountsFile: null,
    schemas: [...DEFAULTS.schemas],
    requireRls: Boolean(raw.requireRls),
    acceptErrors: [],
    dumpTakenAt: null,
    targetTime: null,
    receipt: null,
    operator: null,
    timeoutSec: DEFAULTS.timeoutSec,
    json: Boolean(raw.json),
    selftest: Boolean(raw.selftest),
    help: Boolean(raw.help),
    printReceiptFields: Boolean(raw.printReceiptFields),
  };
  if (options.help || options.printReceiptFields) return { ok: true, options };

  if (raw.decryptWith) {
    if (!filterArgv || filterArgv.length === 0) errors.push('--decrypt-with: put the filter command after `--`');
    if (raw.decrypt !== undefined) errors.push('--decrypt-with cannot be combined with --decrypt');
    options.decrypt = 'filter';
    options.filterArgv = filterArgv;
  } else if (filterArgv) {
    errors.push('unexpected `--`: it is only valid after --decrypt-with');
  }

  if (raw.dump !== undefined) {
    if (raw.dump === '-') errors.push('--dump -: reading the artifact from stdin is not supported (the file is read twice: integrity pass, then restore)');
    else options.dump = raw.dump;
  } else if (!options.selftest) errors.push('--dump is required (or use --selftest)');
  if (options.dump && options.selftest) errors.push('--selftest cannot be combined with --dump');

  if (options.decrypt !== 'filter') {
    if (raw.decrypt !== undefined) {
      if (!['none', 'gpg'].includes(raw.decrypt)) {
        errors.push('--decrypt: expected none or gpg (for age use --decrypt-with -- age -d -i <identity>)');
      } else options.decrypt = raw.decrypt;
    } else if (options.dump && /\.(?:gpg|pgp)$/i.test(options.dump)) options.decrypt = 'gpg';
    else if (options.dump && /\.age$/i.test(options.dump)) {
      errors.push('an .age file needs: --decrypt-with -- age -d -i <identity-file>');
    }
  }

  if (raw.passphraseEnv !== undefined) {
    if (options.decrypt !== 'gpg') errors.push('--passphrase-env is only valid with --decrypt gpg');
    else if (!ENV_NAME.test(raw.passphraseEnv)) {
      errors.push('--passphrase-env: expected the NAME of an environment variable, not a passphrase');
    } else if (!env[raw.passphraseEnv]) {
      errors.push('--passphrase-env: the environment variable it names is not set or is empty');
    } else options.passphraseEnv = raw.passphraseEnv;
  }

  if (raw.image !== undefined) {
    if (!IMAGE_REF.test(raw.image)) errors.push('--image: not a valid image reference');
    else options.image = raw.image;
  }
  if (raw.tmpfsSize !== undefined) {
    if (!/^[1-9][0-9]{0,5}[kKmMgG]$/.test(raw.tmpfsSize)) errors.push('--tmpfs-size: expected e.g. 512m or 4g');
    else options.tmpfsSize = raw.tmpfsSize.toLowerCase();
  }
  if (raw.minBytes !== undefined) {
    const n = parseIntFlag('--min-bytes', raw.minBytes, 0, 2 ** 40, errors);
    if (n !== null) options.minBytes = n;
  }
  if (raw.minTables !== undefined) {
    const n = parseIntFlag('--min-tables', raw.minTables, 0, 1_000_000, errors);
    if (n !== null) options.minTables = n;
  }
  if (raw.timeoutSec !== undefined) {
    const n = parseIntFlag('--timeout-sec', raw.timeoutSec, 5, 86_400, errors);
    if (n !== null) options.timeoutSec = n;
  }
  for (const spec of raw.sentinel) {
    const match = /^([^:]+)(?::(\d{1,9}))?$/.exec(spec);
    const ref = match ? parseTableRef(match[1]) : null;
    if (!ref) errors.push(badValue('--sentinel', 'expected [schema.]table[:minRows] using lowercase identifiers'));
    else options.sentinels.push({ ...ref, minRows: match[2] === undefined ? 1 : Number(match[2]) });
  }
  if (raw.expectCounts !== undefined) options.expectCountsFile = raw.expectCounts;
  if (raw.schema.length > 0) {
    options.schemas = [];
    for (const schema of raw.schema) {
      if (!IDENT.test(schema)) errors.push(badValue('--schema', 'expected a lowercase identifier'));
      else if (!options.schemas.includes(schema)) options.schemas.push(schema);
    }
  }
  for (const spec of raw.acceptError) {
    const at = spec.indexOf('::');
    const pattern = at === -1 ? '' : spec.slice(0, at);
    const justification = at === -1 ? '' : spec.slice(at + 2).trim();
    if (!pattern || justification.length < 10) {
      errors.push(badValue('--accept-error', 'expected "<regex>::<justification of at least 10 characters>"'));
      continue;
    }
    try {
      options.acceptErrors.push({ pattern, justification, regex: new RegExp(pattern) });
    } catch {
      errors.push(badValue('--accept-error', 'the regular expression does not compile'));
    }
  }
  if (raw.dumpTakenAt !== undefined) options.dumpTakenAt = parseInstant('--dump-taken-at', raw.dumpTakenAt, errors);
  if (raw.targetTime !== undefined) options.targetTime = parseInstant('--target-time', raw.targetTime, errors);
  if (options.dumpTakenAt && options.targetTime && Date.parse(options.targetTime) < Date.parse(options.dumpTakenAt)) {
    errors.push(badValue('--target-time', 'is earlier than --dump-taken-at: a recovery point cannot be negative'));
  }
  if (raw.receipt !== undefined) options.receipt = raw.receipt;
  if (raw.operator !== undefined) {
    const hasControl = [...raw.operator].some((ch) => {
      const code = ch.charCodeAt(0);
      return code <= 0x1f || code === 0x7f;
    });
    if (raw.operator.length > 80 || hasControl) {
      errors.push(badValue('--operator', 'at most 80 printable characters'));
    } else options.operator = raw.operator;
  }

  return errors.length > 0 ? { ok: false, errors } : { ok: true, options };
}

/* -------------------------------------------------------------------------- */
/* Dump scanning                                                               */
/* -------------------------------------------------------------------------- */

const MAX_PREFIX = 512;
const MAX_TAIL = 64;
const HEADER_WINDOW_LINES = 20;
/**
 * pg_dump ends a complete plain dump with this line; a PostgreSQL 17.6 or later
 * dump follows it with `--`, a blank line, `\unrestrict <key>` and a blank line
 * (four lines). A dump cut short by a killed pg_dump or a full disk is still a
 * valid gzip with a header and hundreds of CREATE TABLE statements, so the
 * trailer is the only structural evidence that the stream is complete.
 */
export const TRAILER_WINDOW_LINES = 10;
const MARKER = /^-- brightpath-backup-started-at: (\S+)\s*$/;
const HEADER = /^-- PostgreSQL database dump\s*$/;
const TRAILER = /^-- PostgreSQL database dump complete\s*$/;

/** Counts bytes without altering the stream. */
export class ByteCounter extends Transform {
  constructor() {
    super();
    this.bytes = 0;
  }

  _transform(chunk, _encoding, callback) {
    this.bytes += chunk.length;
    callback(null, chunk);
  }
}

/** Hashes and counts bytes without altering the stream. */
export class HashingCounter extends Transform {
  constructor() {
    super();
    this.bytes = 0;
    this.hash = createHash('sha256');
  }

  _transform(chunk, _encoding, callback) {
    this.bytes += chunk.length;
    this.hash.update(chunk);
    callback(null, chunk);
  }

  digest() {
    return this.hash.copy().digest('hex');
  }
}

/**
 * Streaming scanner for a plain-format pg_dump. Memory is bounded: only the
 * first MAX_PREFIX and last MAX_TAIL bytes of each line are retained, and
 * COPY data blocks are skipped so a data row that happens to start with
 * "CREATE TABLE" is not counted as DDL (the nightly workflow's grep counts it).
 */
export class DumpScanner extends Writable {
  constructor() {
    super();
    this.hash = createHash('sha256');
    this.bytes = 0;
    this.lines = 0;
    this.prefix = Buffer.alloc(0);
    this.tail = Buffer.alloc(0);
    this.lineLength = 0;
    this.inCopy = false;
    this.headerPresent = false;
    this.trailerLine = 0;
    this.startedAtMarker = null;
    this.createTableStatements = 0;
    this.copyBlocks = 0;
  }

  _write(chunk, _encoding, callback) {
    this.hash.update(chunk);
    this.bytes += chunk.length;
    let pos = 0;
    while (pos < chunk.length) {
      const newline = chunk.indexOf(0x0a, pos);
      const end = newline === -1 ? chunk.length : newline;
      if (end > pos) this.#append(chunk.subarray(pos, end));
      if (newline === -1) break;
      this.#finishLine();
      pos = newline + 1;
    }
    callback();
  }

  _final(callback) {
    if (this.lineLength > 0) this.#finishLine();
    callback();
  }

  #append(segment) {
    this.lineLength += segment.length;
    const room = MAX_PREFIX - this.prefix.length;
    if (room > 0) this.prefix = Buffer.concat([this.prefix, segment.subarray(0, room)]);
    this.tail = Buffer.concat([this.tail, segment]).subarray(-MAX_TAIL);
  }

  #finishLine() {
    this.lines += 1;
    const start = this.prefix.toString('latin1');
    const end = this.tail.toString('latin1');
    const length = this.lineLength;
    this.prefix = Buffer.alloc(0);
    this.tail = Buffer.alloc(0);
    this.lineLength = 0;

    if (this.inCopy) {
      if (length === 2 && start === '\\.') this.inCopy = false;
      return;
    }
    if (this.lines <= HEADER_WINDOW_LINES) {
      if (HEADER.test(start)) this.headerPresent = true;
      const marker = MARKER.exec(start);
      if (marker && this.startedAtMarker === null) this.startedAtMarker = marker[1];
    }
    if (start.startsWith('COPY ') && end.endsWith(' FROM stdin;')) {
      this.inCopy = true;
      this.copyBlocks += 1;
      return;
    }
    if (TRAILER.test(start)) this.trailerLine = this.lines;
    if (start.startsWith('CREATE TABLE ')) this.createTableStatements += 1;
  }

  facts() {
    return {
      bytes: this.bytes,
      sha256: this.hash.copy().digest('hex'),
      lines: this.lines,
      headerPresent: this.headerPresent,
      trailerPresent: this.trailerLine > 0 && this.lines - this.trailerLine <= TRAILER_WINDOW_LINES,
      createTableStatements: this.createTableStatements,
      copyBlocks: this.copyBlocks,
      startedAtMarker: this.startedAtMarker,
    };
  }
}

/**
 * Scan a gzip stream of a plain pg_dump. Rejects when the gzip is invalid or
 * truncated (the error carries code 'gzip-invalid').
 */
export async function scanGzipStream(source) {
  const counter = new ByteCounter();
  const scanner = new DumpScanner();
  try {
    await pipeline(source, counter, createGunzip(), scanner);
  } catch (error) {
    if (typeof error?.code === 'string' && error.code.startsWith('Z_')) {
      const wrapped = new Error(`gzip stream is invalid or truncated (${error.code})`);
      wrapped.code = 'gzip-invalid';
      wrapped.cause = error;
      throw wrapped;
    }
    throw error;
  }
  return { gzBytes: counter.bytes, ...scanner.facts() };
}

/* -------------------------------------------------------------------------- */
/* Redaction and classification of restore diagnostics                         */
/* -------------------------------------------------------------------------- */

/**
 * Reduce one raw psql stderr line to a message template that cannot carry
 * data: DETAIL/HINT/CONTEXT/QUERY lines are dropped entirely, every quoted
 * span (identifier or literal) becomes <q>, Key (...)=(...) forms are removed
 * and byte sequences (0xc3 0x28) become <hex>. Returns null for lines that are
 * not ERROR/FATAL diagnostics.
 *
 * Fail closed: psql prints one line per diagnostic, so a quoted value that
 * spans lines leaves an unterminated quote here, and an embedded doubled quote
 * can confuse the span matcher. Whenever a quote character, a doubled quote or
 * an unterminated Key (...)=( form is left after the replacements, the message
 * is cut at its first such character and ends in <q>: a template that is
 * shorter than it could be, never one that carries the first line of a value.
 */
export function redactDiagnostic(line) {
  const text = String(line).replace(/^psql:[^:]*:\d+:\s*/, '').trim();
  const match = /^(ERROR|FATAL|PANIC):\s*(.*)$/.exec(text);
  if (!match) return null;
  const original = match[2];
  let message = original;
  message = message.replace(/Key \([^)]*\)=\([^)]*\)/g, 'Key (<q>)=(<q>)');
  message = message.replace(/"(?:[^"]|"")*"/g, '<q>');
  message = message.replace(/'(?:[^']|'')*'/g, '<q>');
  if (/["']/.test(message) || original.includes('""') || /=\((?!<q>\))/.test(message)) {
    const at = original.search(/["']|Key \(|=\(/);
    message = `${original.slice(0, at === -1 ? 0 : at)}<q>`;
  }
  message = message.replace(/\b0[xX][0-9a-fA-F]+(?:\s+0[xX][0-9a-fA-F]+)*/g, '<hex>');
  message = message.replace(/\s+/g, ' ').trim();
  if (message.length > 160) message = `${message.slice(0, 157)}...`;
  return `${match[1]}: ${message}`;
}

/**
 * Group redacted templates and decide a disposition for each class.
 * `templates` is an array of templates or a Map(template -> count).
 */
export function classifyErrors(templates, acceptErrors = []) {
  let counts = templates;
  if (!(templates instanceof Map)) {
    counts = new Map();
    for (const template of templates) counts.set(template, (counts.get(template) ?? 0) + 1);
  }
  const classes = [];
  for (const [template, count] of [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
    const accepted = acceptErrors.find((entry) => entry.regex.test(template));
    classes.push({
      class: template,
      count,
      id: createHash('sha256').update(template).digest('hex').slice(0, 12),
      disposition: accepted ? 'accepted' : 'unexpected',
      justification: accepted ? accepted.justification : null,
    });
  }
  return classes;
}

/* -------------------------------------------------------------------------- */
/* RPO                                                                         */
/* -------------------------------------------------------------------------- */

/** File-name date, e.g. brightpath-backup-2026-09-11.sql.gz or db-backup-2026-09-11. */
export function dumpTimeFromName(fileName) {
  const match = /(\d{4}-\d{2}-\d{2})/.exec(String(fileName));
  if (!match) return null;
  const instant = new Date(`${match[1]}T00:00:00Z`);
  return Number.isNaN(instant.getTime()) ? null : instant.toISOString();
}

/**
 * Resolve the dump instant by authority: explicit argument, then the in-dump
 * marker written inside the (encrypted) artifact, then the file-name date taken
 * as 00:00:00Z, which is the pessimistic reading (the dump ran later that day).
 */
export function resolveDumpInstant({ argument, marker, fileName }) {
  if (argument) return { at: argument, source: 'argument' };
  if (marker && !Number.isNaN(Date.parse(marker))) return { at: new Date(marker).toISOString(), source: 'marker' };
  const named = dumpTimeFromName(fileName);
  if (named) return { at: named, source: 'filename-date-assumed-00:00Z' };
  return { at: null, source: 'unknown' };
}

/**
 * Observed recovery point = assumed instant of loss minus the dump instant. A
 * dump that is LATER than the assumed loss (a future marker, a wrong
 * --target-time or --dump-taken-at, a clock far off) has no meaningful
 * recovery point: observed_* stay null and the caller treats it as invalid
 * (failure code rpo-invalid) rather than reporting an RPO of zero, which a
 * receipt would then support as a claim.
 */
export function computeRpo({ dumpAt, targetTime }) {
  if (!dumpAt) return { target_time: targetTime, dump_at: null, observed_seconds: null, observed_hours: null };
  const seconds = Math.round((Date.parse(targetTime) - Date.parse(dumpAt)) / 1000);
  if (seconds < 0) return { target_time: targetTime, dump_at: dumpAt, observed_seconds: null, observed_hours: null };
  return {
    target_time: targetTime,
    dump_at: dumpAt,
    observed_seconds: seconds,
    observed_hours: Math.round((seconds / 3600) * 100) / 100,
  };
}

/* -------------------------------------------------------------------------- */
/* Receipt contract                                                            */
/* -------------------------------------------------------------------------- */

/**
 * The receipt contract. Each leaf path is documented in
 * docs/ops/BACKUP_AND_RESTORE.md between the receipt-fields markers; a unit
 * test fails when the document and this list drift apart. `[]` marks the
 * element fields of an array.
 */
export const RECEIPT_FIELD_DOCS = Object.freeze({
  schema: 'Receipt schema identifier and version',
  'tool.name': 'Tool name',
  'tool.version': 'Tool version',
  'tool.git_head': 'Repository HEAD of the tool checkout, or null outside a checkout',
  outcome: 'PASS or FAIL',
  'failures[].code': 'Stable failure code (see the failure table)',
  'failures[].message': 'Short operator-facing reason; never contains data values',
  operator: 'Operator label exactly as supplied, or null',
  'host.platform': 'Operating system of the rehearsal host',
  'host.arch': 'CPU architecture of the rehearsal host',
  'host.node': 'Node.js version running the tool',
  'host.docker_server': 'Docker server version, or null when Docker was not reached',
  'host.docker_endpoint':
    'Kind of Docker endpoint the dump was streamed to: local-socket, local-pipe, loopback-tcp, remote or unknown (never the address); remote and unknown need --allow-remote-docker',
  'artifact.file_name': 'Base name of the artifact (no directory)',
  'artifact.ciphertext_sha256': 'SHA-256 of the artifact exactly as stored',
  'artifact.ciphertext_bytes': 'Size of the artifact as stored',
  'artifact.decrypt': 'none, gpg or filter',
  'artifact.gz_bytes': 'Size of the gzip stream after decryption',
  'artifact.sql_sha256': 'SHA-256 of the decompressed SQL',
  'artifact.sql_bytes': 'Size of the decompressed SQL',
  'artifact.header_present': 'pg_dump header found in the first 20 lines',
  'artifact.trailer_present': 'pg_dump completion line (-- PostgreSQL database dump complete) found in the last 10 lines',
  'artifact.create_table_statements': 'CREATE TABLE statements outside COPY data',
  'artifact.dump_at': 'Instant the dump started, or null',
  'artifact.dump_at_source': 'argument, marker, filename-date-assumed-00:00Z or unknown',
  'floors.min_bytes': 'Compressed-size floor applied',
  'floors.min_tables': 'CREATE TABLE floor applied',
  'target.image': 'Image reference rehearsed against',
  'target.image_id': 'Local image ID (content address)',
  'target.image_repo_digest': 'Registry digest of the image, or null for a locally built image',
  'target.server_version': 'PostgreSQL server version string of the target',
  'target.parity': 'matches-production-image or non-production-image (the production image is the default)',
  'timeline.started_at': 'Run start',
  'timeline.integrity_done_at': 'Decrypt/gunzip/header/floor checks finished',
  'timeline.target_ready_at': 'Target accepted connections',
  'timeline.restore_done_at': 'Restore finished',
  'timeline.verify_done_at': 'Verification finished',
  'measured.integrity_seconds': 'Decrypt and integrity pass',
  'measured.provision_seconds': 'Target start to ready',
  'measured.restore_seconds': 'Restore pass',
  'measured.verify_seconds': 'Verification pass',
  'measured.total_seconds': 'Whole rehearsal; the rehearsal component of RTO, not the whole of it',
  'rpo.target_time': 'Assumed instant of loss',
  'rpo.dump_at': 'Dump instant used',
  'rpo.observed_seconds': 'target_time minus dump_at in seconds, or null',
  'rpo.observed_hours': 'The same in hours, or null',
  'restore.psql_exit_code': 'Exit code of the restoring psql',
  'restore.errors_total': 'Number of ERROR/FATAL diagnostics',
  'restore.error_classes[].id': 'Stable short id of the redacted class',
  'restore.error_classes[].class': 'Redacted message template (no data values)',
  'restore.error_classes[].count': 'Occurrences',
  'restore.error_classes[].disposition': 'accepted or unexpected',
  'restore.error_classes[].justification': 'Operator justification for an accepted class, else null',
  'restore.unexpected_error_count': 'Occurrences in classes that were not accepted',
  'verification.tables_total': 'Base tables in non-system schemas after restore',
  'verification.tables_by_schema': 'Base table count per requested schema',
  'verification.rls_enabled_tables': 'Base tables with row level security in the requested schemas',
  'verification.rls_disabled_tables': 'Base tables without row level security in the requested schemas',
  'verification.rls_disabled_sample': 'Up to 25 schema.table names without row level security',
  'verification.policies': 'Policies in the requested schemas',
  'verification.functions': 'Functions in the requested schemas',
  'verification.ledger_head': 'Highest supabase_migrations.schema_migrations version, or null',
  'verification.database_size_bytes': 'Size of the restored database',
  'verification.sentinels[].table': 'schema.table checked',
  'verification.sentinels[].min_rows': 'Required minimum rows',
  'verification.sentinels[].rows': 'Rows found, or null when the table is missing',
  'verification.sentinels[].ok': 'Sentinel satisfied',
  'verification.expected_counts[].table': 'schema.table checked',
  'verification.expected_counts[].expected': 'Exact count supplied',
  'verification.expected_counts[].actual': 'Rows found, or null when the table is missing',
  'verification.expected_counts[].ok': 'Exact match',
  'verification.bff_nonterminal_sessions': 'ACTIVE/REFRESHING BFF sessions present in the restored data (must be revoked before reopening), or null when the table is absent',
  'cleanup.container_removed':
    'Removal of the target container was confirmed (false with --keep, or when it could not be confirmed: the run then fails with cleanup-failed)',
  'cleanup.kept_container': 'Container name left running by --keep, else null',
});

export const RECEIPT_FIELDS = Object.freeze(Object.keys(RECEIPT_FIELD_DOCS).sort());

/** Maps whose keys are data (schema names), documented as one field. */
const OPAQUE_MAPS = new Set(['verification.tables_by_schema']);

/**
 * Flatten a receipt to the leaf-path vocabulary of RECEIPT_FIELDS. Arrays of
 * objects contribute `path[].key` element paths; empty arrays, arrays of
 * primitives and opaque maps are single leaves.
 */
export function receiptPaths(value) {
  const paths = new Set();
  const visit = (node, path) => {
    if (Array.isArray(node)) {
      const objects = node.filter((e) => e !== null && typeof e === 'object' && !Array.isArray(e));
      if (node.length === 0 || objects.length === 0) {
        if (path) paths.add(path);
        return;
      }
      for (const element of objects) visit(element, `${path}[]`);
      return;
    }
    if (node !== null && typeof node === 'object') {
      if (OPAQUE_MAPS.has(path)) {
        paths.add(path);
        return;
      }
      for (const key of Object.keys(node)) visit(node[key], path ? `${path}.${key}` : key);
      return;
    }
    if (path) paths.add(path);
  };
  visit(value, '');
  return [...paths].sort();
}

/** Arrays of objects: an empty one shows up as its own path. */
const OBJECT_ARRAY_FIELDS = Object.freeze([
  'failures',
  'restore.error_classes',
  'verification.sentinels',
  'verification.expected_counts',
]);

/**
 * Compare a receipt with the contract. `unknown` lists paths the contract does
 * not name; `missing` lists contract fields absent from the receipt (an empty
 * array of objects legitimately omits its element fields).
 */
export function receiptConformance(receipt) {
  const actual = new Set(receiptPaths(receipt));
  const contract = new Set(RECEIPT_FIELDS);
  const emptyObjectArrays = OBJECT_ARRAY_FIELDS.filter((field) => actual.has(field));
  for (const field of emptyObjectArrays) actual.delete(field);
  const unknown = [...actual].filter((path) => !contract.has(path)).sort();
  const missing = RECEIPT_FIELDS.filter(
    (field) =>
      !actual.has(field) &&
      !emptyObjectArrays.some((arrayField) => field.startsWith(`${arrayField}[].`)),
  );
  return { unknown, missing };
}

/**
 * Receipt skeleton with every contract field present (null/empty by default),
 * so a failed run still has a complete, comparable shape.
 */
export function emptyReceipt() {
  return {
    schema: RECEIPT_SCHEMA,
    tool: { name: TOOL.name, version: TOOL.version, git_head: null },
    outcome: 'FAIL',
    failures: [],
    operator: null,
    host: { platform: null, arch: null, node: null, docker_server: null, docker_endpoint: null },
    artifact: {
      file_name: null,
      ciphertext_sha256: null,
      ciphertext_bytes: null,
      decrypt: null,
      gz_bytes: null,
      sql_sha256: null,
      sql_bytes: null,
      header_present: null,
      trailer_present: null,
      create_table_statements: null,
      dump_at: null,
      dump_at_source: null,
    },
    floors: { min_bytes: null, min_tables: null },
    target: {
      image: null,
      image_id: null,
      image_repo_digest: null,
      server_version: null,
      parity: null,
    },
    timeline: {
      started_at: null,
      integrity_done_at: null,
      target_ready_at: null,
      restore_done_at: null,
      verify_done_at: null,
    },
    measured: {
      integrity_seconds: null,
      provision_seconds: null,
      restore_seconds: null,
      verify_seconds: null,
      total_seconds: null,
    },
    rpo: { target_time: null, dump_at: null, observed_seconds: null, observed_hours: null },
    restore: { psql_exit_code: null, errors_total: null, error_classes: [], unexpected_error_count: null },
    verification: {
      tables_total: null,
      tables_by_schema: {},
      rls_enabled_tables: null,
      rls_disabled_tables: null,
      rls_disabled_sample: [],
      policies: null,
      functions: null,
      ledger_head: null,
      database_size_bytes: null,
      sentinels: [],
      expected_counts: [],
      bff_nonterminal_sessions: null,
    },
    cleanup: { container_removed: null, kept_container: null },
  };
}

/** Receipt paths that a populated array element would add (for contract checks). */
export const ARRAY_ELEMENT_SAMPLE = Object.freeze({
  failures: [{ code: 'example', message: 'example' }],
  'restore.error_classes': [
    { id: 'x', class: 'x', count: 1, disposition: 'unexpected', justification: null },
  ],
  'verification.sentinels': [{ table: 'public.t', min_rows: 1, rows: 1, ok: true }],
  'verification.expected_counts': [{ table: 'public.t', expected: 1, actual: 1, ok: true }],
});

/** The full path vocabulary of a receipt whose arrays are populated. */
export function sampleReceiptPaths() {
  const receipt = emptyReceipt();
  receipt.failures = ARRAY_ELEMENT_SAMPLE.failures;
  receipt.restore.error_classes = ARRAY_ELEMENT_SAMPLE['restore.error_classes'];
  receipt.verification.sentinels = ARRAY_ELEMENT_SAMPLE['verification.sentinels'];
  receipt.verification.expected_counts = ARRAY_ELEMENT_SAMPLE['verification.expected_counts'];
  receipt.verification.rls_disabled_sample = ['public.example'];
  receipt.verification.tables_by_schema = { public: 1 };
  return receiptPaths(receipt);
}

/** Human-readable receipt contract as a Markdown table. */
export function receiptFieldsMarkdown() {
  const rows = RECEIPT_FIELDS.map((field) => `| \`${field}\` | ${RECEIPT_FIELD_DOCS[field]} |`);
  return ['| Field | Meaning |', '| --- | --- |', ...rows].join('\n');
}
