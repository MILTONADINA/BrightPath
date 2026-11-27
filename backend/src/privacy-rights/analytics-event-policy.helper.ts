/**
 * Feature 83 D2 - product analytics event policy (pure).
 *
 * FR-004 / FR-005 / FR-006, US-83.3 (BP-ANALYTICS-EVENT-001).
 *
 * Analytics is a separately activated capability: only a versioned, approved
 * event inventory may collect an event. An installed SDK or an enabled
 * content (LMS) capability supplies no authority. Denials never change the
 * user operation outcome - callers drop the event and continue.
 */
import {
  TelemetryInventory,
  telemetryAdmitted,
} from './telemetry-inventory.helper';

/** FR-006: denied by default for every telemetry kind. */
export const DENIED_DATA_CLASSES = [
  'GRADE',
  'HEALTH',
  'SAFEGUARDING',
  'PAYMENT',
  'DEVICE_FINGERPRINT',
  'ROOT_JAILBREAK',
  'SOURCE_MAP',
] as const;
export type DeniedDataClass = (typeof DENIED_DATA_CLASSES)[number];

/** Field-name markers of a denied class, checked case-insensitively. */
const DENIED_FIELD_MARKERS: Readonly<Record<DeniedDataClass, RegExp>> = {
  GRADE: /grade|score|mark|result|gpa/i,
  HEALTH: /health|medical|clinic|diagnos|allerg|immuni|medication/i,
  SAFEGUARDING: /safeguard|incident|disciplin|counsel/i,
  PAYMENT: /payment|card|iban|account_?number|mpesa|amount/i,
  DEVICE_FINGERPRINT:
    /fingerprint|device_?id|imei|android_?id|idfa|advertising/i,
  ROOT_JAILBREAK: /root(ed)?_?status|jailbr(oken|eak)|is_?rooted/i,
  SOURCE_MAP: /source_?map|sourcemap|\.map$/i,
};

/** Returns the denied classes a field name (or tagged class list) reveals. */
export function deniedClassesIn(
  fieldNames: readonly string[],
  taggedClasses: readonly string[] = [],
): DeniedDataClass[] {
  const found = new Set<DeniedDataClass>();
  for (const c of DENIED_DATA_CLASSES) {
    if (taggedClasses.includes(c)) found.add(c);
    if (fieldNames.some((f) => DENIED_FIELD_MARKERS[c].test(f))) found.add(c);
  }
  return [...found];
}

export interface AnalyticsEventInventoryEntry {
  readonly eventName: string;
  readonly version: number;
  readonly category: 'PRODUCT' | 'LMS';
  readonly purpose: string;
  /** CONSENT, or an independently evidenced lawful basis reference. */
  readonly lawfulBasis:
    | { readonly kind: 'CONSENT' }
    | { readonly kind: 'EVIDENCED'; readonly ref: string };
  readonly minimumFields: readonly string[];
  readonly subjectAudience: string;
  readonly retentionPolicyRef: string;
  readonly offlineBehaviour: 'DROP' | 'QUEUE';
  /** Minimum cohort before any aggregate is shown (LMS metrics). */
  readonly aggregationThreshold: number;
  readonly killSwitchActive: boolean;
}

export interface AnalyticsEvent {
  readonly eventName: string;
  readonly fields: Readonly<Record<string, unknown>>;
  /** Data classes the producer tagged; tags can only add denials. */
  readonly dataClasses?: readonly string[];
}

export interface AnalyticsSubjectState {
  readonly consent: 'GRANTED' | 'WITHDRAWN' | 'ABSENT';
  readonly isMinor: boolean | null;
  readonly deleted: boolean;
}

export interface AnalyticsCollectionState {
  readonly inventories: readonly TelemetryInventory[];
  readonly presentKeys: ReadonlySet<string>;
  readonly events: readonly AnalyticsEventInventoryEntry[];
  readonly subject: AnalyticsSubjectState;
  readonly offline: boolean;
  readonly providerAvailable: boolean;
}

/** Closed denial vocabulary; also the bounded `reason` label value set. */
export const ANALYTICS_DENIAL_CODES = [
  'ANALYTICS.INVENTORY.MISSING',
  'ANALYTICS.INVENTORY.KILLED',
  'ANALYTICS.EVENT.NOT_INVENTORIED',
  'ANALYTICS.EVENT.KILLED',
  'ANALYTICS.DATA_CLASS.DENIED',
  'ANALYTICS.CONSENT.ABSENT',
  'ANALYTICS.CONSENT.WITHDRAWN',
  'ANALYTICS.SUBJECT.MINOR',
  'ANALYTICS.SUBJECT.DELETED',
  'ANALYTICS.OFFLINE.DROPPED',
  'ANALYTICS.PROVIDER.UNAVAILABLE',
] as const;
export type AnalyticsDenialCode = (typeof ANALYTICS_DENIAL_CODES)[number];

export type AnalyticsVerdict =
  | {
      readonly allowed: true;
      readonly entry: AnalyticsEventInventoryEntry;
      /** Only the inventoried minimum fields survive. */
      readonly fields: Readonly<Record<string, unknown>>;
    }
  | { readonly allowed: false; readonly code: AnalyticsDenialCode };

/**
 * FR-004 / FR-005 / FR-006: the single collection decision. Evaluated again
 * on replay; nothing an SDK default supplies is consulted.
 */
export function eventAllowed(
  event: AnalyticsEvent,
  state: AnalyticsCollectionState,
): AnalyticsVerdict {
  const admission = telemetryAdmitted(
    'ANALYTICS',
    state.inventories,
    state.presentKeys,
  );
  if (!admission.admitted) {
    return {
      allowed: false,
      code:
        admission.code === 'TELEMETRY.INVENTORY.KILLED'
          ? 'ANALYTICS.INVENTORY.KILLED'
          : 'ANALYTICS.INVENTORY.MISSING',
    };
  }
  const entry = state.events.find((e) => e.eventName === event.eventName);
  if (!entry)
    return { allowed: false, code: 'ANALYTICS.EVENT.NOT_INVENTORIED' };
  if (entry.killSwitchActive)
    return { allowed: false, code: 'ANALYTICS.EVENT.KILLED' };
  if (
    deniedClassesIn(Object.keys(event.fields), event.dataClasses ?? []).length >
    0
  ) {
    return { allowed: false, code: 'ANALYTICS.DATA_CLASS.DENIED' };
  }
  if (state.subject.deleted)
    return { allowed: false, code: 'ANALYTICS.SUBJECT.DELETED' };
  // Age basis unknown counts as a minor: no age or consent is ever invented.
  if (state.subject.isMinor !== false) {
    return { allowed: false, code: 'ANALYTICS.SUBJECT.MINOR' };
  }
  if (entry.lawfulBasis.kind === 'CONSENT') {
    if (state.subject.consent === 'WITHDRAWN') {
      return { allowed: false, code: 'ANALYTICS.CONSENT.WITHDRAWN' };
    }
    if (state.subject.consent !== 'GRANTED') {
      return { allowed: false, code: 'ANALYTICS.CONSENT.ABSENT' };
    }
  } else if (state.subject.consent === 'WITHDRAWN') {
    // An objection-style withdrawal still stops optional analytics.
    return { allowed: false, code: 'ANALYTICS.CONSENT.WITHDRAWN' };
  }
  if (state.offline && entry.offlineBehaviour === 'DROP') {
    return { allowed: false, code: 'ANALYTICS.OFFLINE.DROPPED' };
  }
  if (!state.offline && !state.providerAvailable) {
    return { allowed: false, code: 'ANALYTICS.PROVIDER.UNAVAILABLE' };
  }
  const fields: Record<string, unknown> = {};
  for (const name of entry.minimumFields) {
    if (name in event.fields) fields[name] = event.fields[name];
  }
  return { allowed: true, entry, fields };
}

export interface QueuedAnalyticsEvent {
  readonly event: AnalyticsEvent;
  readonly enqueuedAt: Date;
}

/**
 * FR-005: replay re-evaluates every queued event against the current state;
 * a withdrawal drops the whole queue immediately.
 */
export function replayQueuedEvents(
  queue: readonly QueuedAnalyticsEvent[],
  state: AnalyticsCollectionState,
): { readonly send: QueuedAnalyticsEvent[]; readonly dropped: number } {
  if (state.subject.consent === 'WITHDRAWN') {
    return { send: [], dropped: queue.length };
  }
  const send = queue.filter(
    (q) => eventAllowed(q.event, { ...state, offline: false }).allowed,
  );
  return { send, dropped: queue.length - send.length };
}

/** FR-006: an LMS aggregate below its inventoried minimum cohort is suppressed. */
export function lmsAggregateVisible(
  entry: AnalyticsEventInventoryEntry,
  cohortSize: number,
): boolean {
  return entry.category === 'LMS'
    ? cohortSize >= entry.aggregationThreshold && entry.aggregationThreshold > 0
    : true;
}
