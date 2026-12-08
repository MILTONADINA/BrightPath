/**
 * INV-SEC-113 sweep (INV-VERIFY-013): every job kind enqueued anywhere in
 * backend/src has a strict payload parser. The scan finds every enqueue call
 * site; each one must name a literal `QUEUE_NAMES.X` + job name whose kind is
 * in JOB_PAYLOAD_KINDS, or be one of the declared forwarders below (which
 * only pass a caller's kind through). A new enqueue site that is neither
 * fails this spec until its kind gets a parser.
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { JOB_PAYLOAD_KINDS } from './job-payload.helper';
import { QUEUE_NAMES } from './queue.constants';

const SRC = join(__dirname, '..');

/** Sites that forward a caller-chosen kind; never a new kind of their own. */
const FORWARDERS: Readonly<Record<string, number>> = {
  // PgQueueService.enqueue -> enqueueJob (kinds are the literal this.enqueue sites).
  'queues/pg-queue.service.ts': 1,
  // enqueueJob -> enqueueInTransaction or one standalone create.
  'queues/pg-queue-enqueue.helper.ts': 2,
  // enqueueInTransaction's own insert.
  'queues/job-outbox.helper.ts': 1,
  // enqueueStampedJob's own insert.
  'queues/queued-intent-authority.helper.ts': 1,
  // A schedule policy's target queue/name: data-chosen, so the drain refuses
  // any uncatalogued or unparsable target (JOB.PAYLOAD.UNKNOWN_KIND / INVALID).
  'queues/job-schedule-tick.service.ts': 1,
};

/** Durable-insert entry points (the facade's own `this.enqueue` is counted in its class only). */
const CALL =
  /\b(?:enqueueInTransaction|enqueueJob|enqueueStampedJob)\(|\bjob_queue\.create\(/g;
const FACADE_CALL = /\bthis\.enqueue\(/g;
const FACADE_CLASS = /\bclass PgQueueService\b/;
const DECLARATION =
  /function (?:enqueueInTransaction|enqueueJob|enqueueStampedJob)\(/g;
const FACADE = /this\.enqueue\(\s*QUEUE_NAMES\.(\w+),\s*'([^']+)'/g;
const OUTBOX =
  /enqueueInTransaction\([^,]+,\s*\{\s*queue:\s*QUEUE_NAMES\.(\w+),\s*name:\s*(?:'([^']+)'|(\w+))/g;

interface EnqueueScan {
  kinds: string[];
  unresolved: number;
}

function queueOf(key: string): string {
  const entry = Object.entries(QUEUE_NAMES).find(([k]) => k === key);
  if (!entry) throw new Error(`unknown QUEUE_NAMES.${key}`);
  return entry[1];
}

/** Kinds named by literal enqueue sites in one file, and sites left unnamed. */
function scanEnqueueSites(source: string): EnqueueScan {
  const facade = FACADE_CLASS.test(source)
    ? (source.match(FACADE_CALL) ?? []).length
    : 0;
  const calls = (source.match(CALL) ?? []).length + facade;
  const declarations = (source.match(DECLARATION) ?? []).length;
  const kinds: string[] = [];
  for (const m of source.matchAll(FACADE))
    kinds.push(`${queueOf(m[1])}/${m[2]}`);
  for (const m of source.matchAll(OUTBOX)) {
    const constant = m[3]
      ? new RegExp(`const ${m[3]} = '([^']+)'`).exec(source)?.[1]
      : undefined;
    kinds.push(`${queueOf(m[1])}/${m[2] ?? constant ?? '?'}`);
  }
  return { kinds, unresolved: calls - declarations - kinds.length };
}

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.ts$/.test(name) && !/\.(spec|test)\.ts$/.test(name) ? [path] : [];
  });
}

describe('INV-SEC-113 every enqueued job kind has a payload parser', () => {
  const scans = sources(SRC).map((path) => ({
    file: relative(SRC, path).split('\\').join('/'),
    scan: scanEnqueueSites(readFileSync(path, 'utf8')),
  }));
  const sites = scans.filter(
    ({ scan }) => scan.kinds.length > 0 || scan.unresolved !== 0,
  );

  it('finds the known producers (the scan is not vacuous)', () => {
    const kinds = new Set(sites.flatMap(({ scan }) => scan.kinds));
    expect(kinds).toEqual(
      new Set([
        'email/send-template-email',
        'email/send-bulk-email',
        'report/generate-report-card',
        'report/generate-bulk-reports',
        'sms/send-sms',
        'sms/send-bulk-sms',
        'import/process-import',
        'provider-session-revoke/provider-session-revoke',
      ]),
    );
  });

  it('every literal enqueue kind has a parser', () => {
    const missing = sites.flatMap(({ file, scan }) =>
      scan.kinds
        .filter((k) => !JOB_PAYLOAD_KINDS.has(k))
        .map((k) => `${file}: ${k}`),
    );
    expect(missing).toEqual([]);
  });

  it('every non-literal enqueue site is a declared forwarder', () => {
    const unresolved = Object.fromEntries(
      sites
        .filter(({ scan }) => scan.unresolved !== 0)
        .map(({ file, scan }) => [file, scan.unresolved]),
    );
    expect(unresolved).toEqual(FORWARDERS);
  });

  it('flags a new kind without a parser and a non-literal site', () => {
    const scan = scanEnqueueSites(
      "await enqueueInTransaction(tx, { queue: QUEUE_NAMES.SMS, name: 'send-mms', payload });\n" +
        'await enqueueInTransaction(tx, { queue: q, name: n, payload });',
    );
    expect(scan).toEqual({ kinds: ['sms/send-mms'], unresolved: 1 });
    expect(JOB_PAYLOAD_KINDS.has('sms/send-mms')).toBe(false);
  });
});
