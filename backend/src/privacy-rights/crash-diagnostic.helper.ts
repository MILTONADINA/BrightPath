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

/** Replaces id-shaped and numeric path segments with a template marker. */
export function toRouteTemplate(
  path: string | null | undefined,
): string | null {
  if (!path) return null;
  const noQuery = path.split('?')[0].split('#')[0];
  return noQuery
    .split('/')
    .map((seg) =>
      UUID.test(seg) || /^\d+$/.test(seg) || /^[A-Za-z0-9_-]{20,}$/.test(seg)
        ? ':id'
        : seg,
    )
    .join('/');
}

function safeClass(name: unknown): string {
  return typeof name === 'string' && /^[A-Za-z_$][\w$.]{0,99}$/.test(name)
    ? name
    : 'Error';
}

function safeFrame(raw: Record<string, unknown>): CrashFrame {
  const filename =
    typeof raw.filename === 'string' ? raw.filename.replace(/\?.*$/, '') : '';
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
