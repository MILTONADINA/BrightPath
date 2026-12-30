/**
 * Feature 83 D2 - crash diagnostic minimisation at the source (pure).
 *
 * FR-010 / FR-011, US-83.4 (BP-CRASH-EVENT-001).
 *
 * A crash diagnostic carries ONLY: exception class, stack (frame locations, no
 * message text or variables), route template, release SHA and opaque ids.
 * Everything else - messages, request bodies, headers, cookies, user email/ip,
 * breadcrumbs, screenshots, extras and contexts - is dropped by construction
 * (allowlist, not denylist). Operational approval never enables crash payloads.
 */
import {
  TelemetryInventory,
  telemetryAdmitted,
} from './telemetry-inventory.helper';
import { deniedClassesIn } from './analytics-event-policy.helper';
import { catalogueRouteTemplate } from './crash-route-template.helper';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SHA = /^[0-9a-f]{7,40}$/i;

export interface CrashFrame {
  readonly filename: string;
  readonly function: string;
  readonly lineno: number | null;
  readonly colno: number | null;
}

/** The only shape that may leave the process. */
export interface CrashDiagnostic {
  readonly exceptionClass: string;
  readonly frames: readonly CrashFrame[];
  readonly routeTemplate: string | null;
  readonly releaseSha: string | null;
  readonly opaqueIds: Readonly<Record<string, string>>;
}

/**
 * The route template of a raw request path or SDK transaction name
 * (`METHOD /path`): derived from the KNOWN route shapes in the operation
 * catalogue, not from how a segment looks. Only literal segments of the
 * matching known route survive; route parameters become `:id`; a path that
 * matches no known route collapses to `/:unknown-route` (fail closed), so a
 * learner name, email, IP, phone number or token never leaves the process
 * (BP-CRASH-EVENT-001 seeded-canary test). See crash-route-template.helper.ts.
 */
export function toRouteTemplate(
  path: string | null | undefined,
): string | null {
  return catalogueRouteTemplate(path);
}

function safeClass(name: unknown): string {
  return typeof name === 'string' && /^[A-Za-z_$][\w$.]{0,99}$/.test(name)
    ? name
    : 'Error';
}

/**
 * Same output as `filename.replace(/\?.*$/, '')` in linear time: that pattern
 * restarts at every `?` before the last line terminator and reads to it, which
 * is quadratic on a long run of `?` (CWE-1333, SEC-F18 sibling). `.` stops at
 * a line terminator and `$` is the end of input, so the match is the first `?`
 * after the last line terminator, to the end.
 */
function stripQuery(filename: string): string {
  const lastBreak = Math.max(
    filename.lastIndexOf('\n'),
    filename.lastIndexOf('\r'),
    filename.lastIndexOf('\u2028'),
    filename.lastIndexOf('\u2029'),
  );
  const query = filename.indexOf('?', lastBreak + 1);
  return query === -1 ? filename : filename.slice(0, query);
}

function safeFrame(raw: Record<string, unknown>): CrashFrame {
  const filename =
    typeof raw.filename === 'string' ? stripQuery(raw.filename) : '';
  return {
    filename: filename.slice(0, 300),
    function:
      typeof raw.function === 'string' ? raw.function.slice(0, 200) : '',
    lineno: typeof raw.lineno === 'number' ? raw.lineno : null,
    colno: typeof raw.colno === 'number' ? raw.colno : null,
  };
}

/** Parses a V8 stack into frame locations, discarding the message line. */
export function framesFromStack(stack: string | undefined): CrashFrame[] {
  if (!stack) return [];
  const frames: CrashFrame[] = [];
  for (const line of stack.split('\n')) {
    const m = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/.exec(line);
    if (!m) continue;
    frames.push(
      safeFrame({
        function: m[1] ?? '',
        filename: m[2],
        lineno: Number(m[3]),
        colno: Number(m[4]),
      }),
    );
  }
  return frames.slice(0, 100);
}

export interface RawCrashInput {
  readonly error: unknown;
  readonly path?: string | null;
  readonly releaseSha?: string | null;
  readonly opaqueIds?: Readonly<Record<string, unknown>>;
}

/** FR-010: builds the minimal diagnostic from anything an SDK could collect. */
export function redactDiagnostic(input: RawCrashInput): CrashDiagnostic {
  const err = input.error as {
    name?: unknown;
    constructor?: { name?: unknown };
    stack?: unknown;
  };
  const opaqueIds: Record<string, string> = {};
  for (const [k, v] of Object.entries(input.opaqueIds ?? {})) {
    if (typeof v === 'string' && UUID.test(v)) opaqueIds[k] = v;
  }
  return {
    exceptionClass: safeClass(err?.constructor?.name ?? err?.name),
    frames: framesFromStack(
      typeof err?.stack === 'string' ? err.stack : undefined,
    ),
    routeTemplate: toRouteTemplate(input.path ?? null),
    releaseSha:
      typeof input.releaseSha === 'string' && SHA.test(input.releaseSha)
        ? input.releaseSha
        : null,
    opaqueIds,
  };
}

/**
 * Sentry-shaped event minimiser for the backend beforeSend hook (FR-010).
 * Returns a NEW object built from an allowlist; the input is never mutated.
 */
export function minimiseSentryEvent(
  event: Record<string, unknown>,
): Record<string, unknown> {
  const exception = event.exception as
    { values?: Array<Record<string, unknown>> } | undefined;
  const values = (exception?.values ?? []).slice(0, 5).map((v) => {
    const st = v.stacktrace as
      { frames?: Array<Record<string, unknown>> } | undefined;
    return {
      type: safeClass(v.type),
      value: '',
      stacktrace: { frames: (st?.frames ?? []).slice(-100).map(safeFrame) },
    };
  });
  const user = event.user as { id?: unknown } | undefined;
  const tags = (event.tags ?? {}) as Record<string, unknown>;
  const safeTags: Record<string, string> = {};
  for (const [k, v] of Object.entries(tags)) {
    if (typeof v === 'string' && UUID.test(v)) safeTags[k] = v;
  }
  const out: Record<string, unknown> = {
    event_id:
      typeof event.event_id === 'string' &&
      /^[0-9a-f]{32}$/i.test(event.event_id)
        ? event.event_id
        : undefined,
    timestamp:
      typeof event.timestamp === 'number' ? event.timestamp : undefined,
    platform: typeof event.platform === 'string' ? event.platform : undefined,
    exception: { values },
    level: event.level === 'warning' ? 'warning' : 'error',
    environment:
      typeof event.environment === 'string' ? event.environment : undefined,
    release:
      typeof event.release === 'string' && SHA.test(event.release)
        ? event.release
        : undefined,
    transaction:
      toRouteTemplate(
        typeof event.transaction === 'string' ? event.transaction : null,
      ) ?? undefined,
    tags: safeTags,
  };
  if (typeof user?.id === 'string' && UUID.test(user.id)) {
    out.user = { id: user.id };
  }
  return out;
}

export type CrashCollectionVerdict =
  | { readonly collect: true; readonly diagnostic: CrashDiagnostic }
  | {
      readonly collect: false;
      readonly code:
        | 'CRASH.INVENTORY.MISSING'
        | 'CRASH.INVENTORY.KILLED'
        | 'CRASH.DATA_CLASS.DENIED'
        | 'CRASH.CONSENT.WITHDRAWN';
    };

/**
 * FR-011: collection needs the CRASH inventory itself (OPERATIONAL is never
 * borrowed), denies grade/health/fingerprint/source-map canaries, and stops
 * when the subject has withdrawn.
 */
export function crashCollectionAdmitted(
  diagnostic: CrashDiagnostic,
  payloadFieldNames: readonly string[],
  inventories: readonly TelemetryInventory[],
  presentKeys: ReadonlySet<string>,
  consentWithdrawn: boolean,
): CrashCollectionVerdict {
  const admission = telemetryAdmitted('CRASH', inventories, presentKeys);
  if (!admission.admitted) {
    return {
      collect: false,
      code:
        admission.code === 'TELEMETRY.INVENTORY.KILLED'
          ? 'CRASH.INVENTORY.KILLED'
          : 'CRASH.INVENTORY.MISSING',
    };
  }
  if (consentWithdrawn)
    return { collect: false, code: 'CRASH.CONSENT.WITHDRAWN' };
  // Frame file names are code locations (a grades.service.ts frame is not grade
  // data); only a source-map reference is a canary there.
  const sourceMapFrame = diagnostic.frames.some((f) =>
    /\.map$/i.test(f.filename),
  );
  if (sourceMapFrame || deniedClassesIn(payloadFieldNames).length > 0) {
    return { collect: false, code: 'CRASH.DATA_CLASS.DENIED' };
  }
  return { collect: true, diagnostic };
}

/** FR-011: a known withdrawal drops every queued crash event immediately. */
export function replayQueuedCrashes<T>(
  queue: readonly T[],
  consentWithdrawn: boolean,
  admitted: (item: T) => boolean,
): { readonly send: T[]; readonly dropped: number } {
  if (consentWithdrawn) return { send: [], dropped: queue.length };
  const send = queue.filter(admitted);
  return { send, dropped: queue.length - send.length };
}

// ------------------------------------------- backend Sentry wiring (FR-010/11)

function objectKeys(value: unknown): string[] {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? Object.keys(value)
    : [];
}

/**
 * FR-011: the payload field NAMES a raw Sentry event carries outside the
 * allowlist (extras, tags, contexts' custom keys, request data). A denied
 * class among them (grade, health, fingerprint, source map, ...) denies the
 * whole diagnostic at collection; values are never inspected or copied.
 */
export function sentryPayloadFieldNames(
  event: Readonly<Record<string, unknown>>,
): string[] {
  const request = event.request as { data?: unknown } | undefined;
  return [
    ...objectKeys(event.extra),
    ...objectKeys(event.tags),
    ...objectKeys(request?.data),
  ];
}

/** Rebuilds the CrashDiagnostic view of an already minimised Sentry event. */
export function crashDiagnosticFromSentryEvent(
  minimised: Readonly<Record<string, unknown>>,
): CrashDiagnostic {
  const exception = minimised.exception as
    | {
        values?: Array<{
          type?: unknown;
          stacktrace?: { frames?: CrashFrame[] };
        }>;
      }
    | undefined;
  const first = exception?.values?.[0];
  const frames = (exception?.values ?? []).flatMap(
    (v) => v.stacktrace?.frames ?? [],
  );
  const user = minimised.user as { id?: string } | undefined;
  return {
    exceptionClass: safeClass(first?.type),
    frames,
    routeTemplate:
      typeof minimised.transaction === 'string' ? minimised.transaction : null,
    releaseSha:
      typeof minimised.release === 'string' ? minimised.release : null,
    opaqueIds: user?.id ? { userId: user.id } : {},
  };
}

/** A capture held in process until the crash transport is ready. */
export interface PendingCrash {
  readonly exception: unknown;
  /** Extra field NAMES only; values never enter the queue. */
  readonly payloadFieldNames: readonly string[];
  /** Opaque subject id (UUID) when known; used for consent withdrawal. */
  readonly subjectId: string | null;
  readonly requestId: string | null;
}

/** Bounded queue: the oldest capture is dropped first when full. */
export const MAX_PENDING_CRASHES = 50;
/** Bounded withdrawn-subject cache; overflow fails closed (all crashes off). */
export const MAX_WITHDRAWN_SUBJECTS = 10_000;

/** Keeps only an opaque UUID; anything else becomes null. */
export function opaqueId(value: unknown): string | null {
  return typeof value === 'string' && UUID.test(value) ? value : null;
}

/**
 * FR-011: on a subject's withdrawal, that subject's queued crashes are dropped
 * through `replayQueuedCrashes` (withdrawn = true); others stay queued.
 */
export function dropWithdrawnSubjectCrashes(
  queue: readonly PendingCrash[],
  subjectId: string,
): { readonly kept: PendingCrash[]; readonly dropped: number } {
  const own = queue.filter((q) => q.subjectId === subjectId);
  const { dropped } = replayQueuedCrashes(own, true, () => true);
  return { kept: queue.filter((q) => q.subjectId !== subjectId), dropped };
}

/**
 * Process-wide withdrawal cache shared by every gate (the bootstrap Sentry
 * instance and the DI instance both register beforeSend). Overflow fails
 * closed: every crash diagnostic is refused from then on.
 */
const crashConsent = { withdrawn: new Set<string>(), overflow: false };

export type CrashCountOutcome = 'sent' | 'denied' | 'dropped';

/**
 * FR-010 / FR-011 / US-83.4: the stateful crash-collection gate behind the
 * backend Sentry service. It owns the bounded pending queue and applies the
 * CRASH inventory (never OPERATIONAL), the live kill-switch key, the denied
 * data classes and consent withdrawal at capture, at beforeSend and on replay.
 */
export class CrashCaptureGate {
  private pending: PendingCrash[] = [];

  constructor(
    private readonly inventories: readonly TelemetryInventory[],
    private readonly count: (outcome: CrashCountOutcome, n: number) => void,
    private readonly env: () => Readonly<
      Record<string, string | undefined>
    > = () => process.env,
  ) {}

  get pendingCount(): number {
    return this.pending.length;
  }

  /** The CRASH inventory itself is approved and its kill-switch key is set. */
  crashAdmitted(): boolean {
    return telemetryAdmitted('CRASH', this.inventories, this.presentKeys())
      .admitted;
  }

  isWithdrawn(subjectId: string | null): boolean {
    return (
      crashConsent.overflow ||
      (subjectId !== null && crashConsent.withdrawn.has(subjectId))
    );
  }

  /** Sentry beforeSend: the minimised event, or null when refused. */
  filterEvent(
    event: Readonly<Record<string, unknown>>,
  ): Record<string, unknown> | null {
    const minimised = minimiseSentryEvent(event);
    const diagnostic = crashDiagnosticFromSentryEvent(minimised);
    const verdict = crashCollectionAdmitted(
      diagnostic,
      sentryPayloadFieldNames(event),
      this.inventories,
      this.presentKeys(),
      this.isWithdrawn(diagnostic.opaqueIds.userId ?? null),
    );
    this.count(verdict.collect ? 'sent' : 'denied', 1);
    return verdict.collect ? minimised : null;
  }

  /** Builds a capture; values of extras never enter it (names only). */
  toPending(
    exception: unknown,
    extras: Readonly<Record<string, unknown>> | undefined,
    subjectId: string | undefined,
  ): PendingCrash {
    return {
      exception,
      payloadFieldNames: Object.keys(extras ?? {}),
      subjectId: opaqueId(subjectId),
      requestId: opaqueId(extras?.requestId),
    };
  }

  hold(item: PendingCrash): void {
    this.pending = [...this.pending, item].slice(-MAX_PENDING_CRASHES);
  }

  /** Decision for one capture before it reaches the SDK. */
  sendAdmitted(item: PendingCrash): boolean {
    const verdict = crashCollectionAdmitted(
      redactDiagnostic({ error: item.exception }),
      item.payloadFieldNames,
      this.inventories,
      this.presentKeys(),
      this.isWithdrawn(item.subjectId),
    );
    if (!verdict.collect) this.count('denied', 1);
    return verdict.collect;
  }

  /** Empties the queue, returning only captures replay may still send. */
  takeReplay(): PendingCrash[] {
    const queue = this.pending;
    this.pending = [];
    const { send, dropped } = replayQueuedCrashes(
      queue,
      crashConsent.overflow,
      (q) => !this.isWithdrawn(q.subjectId),
    );
    if (dropped > 0) this.count('dropped', dropped);
    return send;
  }

  /**
   * Consent-withdrawal hook: future crashes of the subject are refused and
   * its queued crashes drop immediately. An id that is not an opaque UUID
   * cannot be matched, so the whole queue drops (fail closed).
   */
  withdraw(subjectId: string): number {
    const id = opaqueId(subjectId);
    if (id !== null && !crashConsent.withdrawn.has(id)) {
      if (crashConsent.withdrawn.size >= MAX_WITHDRAWN_SUBJECTS) {
        crashConsent.overflow = true;
      } else {
        crashConsent.withdrawn.add(id);
      }
    }
    let dropped: number;
    if (id === null || crashConsent.overflow) {
      dropped = replayQueuedCrashes(this.pending, true, () => true).dropped;
      this.pending = [];
    } else {
      const result = dropWithdrawnSubjectCrashes(this.pending, id);
      this.pending = result.kept;
      dropped = result.dropped;
    }
    if (dropped > 0) this.count('dropped', dropped);
    return dropped;
  }

  private presentKeys(): ReadonlySet<string> {
    const env = this.env();
    const keys = new Set<string>();
    for (const inv of this.inventories) {
      const v = env[inv.killSwitchKey];
      if (typeof v === 'string' && v.length > 0) keys.add(inv.killSwitchKey);
    }
    return keys;
  }
}
