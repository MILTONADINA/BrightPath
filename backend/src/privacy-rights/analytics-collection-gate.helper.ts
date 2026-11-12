import { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  TelemetryInventory,
  telemetryAdmitted,
} from './telemetry-inventory.helper';
import {
  ANALYTICS_EVENT_INVENTORY,
  TELEMETRY_RELEASE_MANIFEST,
  presentTelemetryKeys,
} from './telemetry-release-manifest';
import {
  AnalyticsEvent,
  AnalyticsEventInventoryEntry,
  AnalyticsSubjectState,
  AnalyticsVerdict,
  QueuedAnalyticsEvent,
  eventAllowed,
  replayQueuedEvents,
} from './analytics-event-policy.helper';

const logger = new Logger('AnalyticsCollectionGate');

type Env = Readonly<Record<string, string | undefined>>;

/**
 * The subject state used when the caller cannot prove better: no consent,
 * age basis unknown (counts as a minor), not deleted. Never invented upward.
 */
export const UNKNOWN_ANALYTICS_SUBJECT: AnalyticsSubjectState = {
  consent: 'ABSENT',
  isMinor: null,
  deleted: false,
};

/** Runtime facts the caller knows about the collection attempt. */
export interface AnalyticsCollectionContext {
  readonly subject: AnalyticsSubjectState;
  readonly offline?: boolean;
  /** Provider reachability; unknown counts as unavailable (fail closed). */
  readonly providerAvailable?: boolean;
}

/** Overridable sources; defaults are the code-reviewed release manifest. */
export interface AnalyticsCollectionSources {
  readonly env?: Env;
  readonly inventories?: readonly TelemetryInventory[];
  readonly events?: readonly AnalyticsEventInventoryEntry[];
}

function stateFor(
  ctx: AnalyticsCollectionContext,
  src: AnalyticsCollectionSources,
) {
  const inventories = src.inventories ?? TELEMETRY_RELEASE_MANIFEST;
  return {
    inventories,
    // The kill-switch keys of the inventories actually evaluated: a key is
    // only "present" for the inventory whose admission it gates.
    presentKeys: presentTelemetryKeys(src.env ?? process.env, inventories),
    events: src.events ?? ANALYTICS_EVENT_INVENTORY,
    subject: ctx.subject,
    offline: ctx.offline ?? false,
    providerAvailable: ctx.providerAvailable ?? false,
  };
}

/** analytics_events_denied_total{reason}: one bounded log line per denial. */
function recordDenial(verdict: AnalyticsVerdict): void {
  if (verdict.allowed) return;
  logger.log(
    JSON.stringify({
      metric: 'analytics_events_denied_total',
      reason: verdict.code,
    }),
  );
}

/**
 * Feature 83 FR-005 / FR-006 / US-83.3: the per-event decision behind the
 * inventory admission. Disabled, withdrawn, minor, sensitive (grade, health,
 * safeguarding, payment, device fingerprint, root/jailbreak, source map),
 * deleted, offline-drop, provider-outage and un-inventoried (including LMS)
 * events are refused. It NEVER throws: the caller drops a refused event and
 * the user operation keeps its truthful outcome. Only `verdict.fields` (the
 * inventoried minimum fields) may be persisted or sent.
 */
export function admitAnalyticsEvent(
  event: AnalyticsEvent,
  ctx: AnalyticsCollectionContext,
  src: AnalyticsCollectionSources = {},
): AnalyticsVerdict {
  const verdict = eventAllowed(event, stateFor(ctx, src));
  recordDenial(verdict);
  return verdict;
}

/**
 * FR-005: queued events are re-evaluated on replay against the CURRENT state
 * and inventory; a withdrawal drops the whole queue. Session replay is never a
 * telemetry kind admitted here (FR-006: off absent a distinct decision).
 */
export function replayAnalyticsQueue(
  queue: readonly QueuedAnalyticsEvent[],
  ctx: AnalyticsCollectionContext,
  src: AnalyticsCollectionSources = {},
): { readonly send: QueuedAnalyticsEvent[]; readonly dropped: number } {
  return replayQueuedEvents(queue, stateFor(ctx, src));
}

/**
 * Feature 83 FR-004 / US-83.3: a backend analytics-event route answers the
 * single disabled-operation response, before any read or write, unless the
 * release manifest carries an approved ANALYTICS inventory with its provider
 * key present. An installed SDK or a route existing supplies no authority.
 * BP-ANALYTICS-EVENT-001 is list C (disabled), so today this always refuses.
 *
 * Once admitted, the event payload itself must pass `eventAllowed`: without
 * an event there is nothing to evaluate, so the route still refuses (fail
 * closed). With one, the verdict is returned instead of thrown, so a refused
 * event changes nothing about the user operation; the caller persists only
 * when `verdict.allowed` and only `verdict.fields`.
 */
export function assertAnalyticsCollectionAdmitted(
  env: Env = process.env,
  event?: AnalyticsEvent,
  ctx: AnalyticsCollectionContext = { subject: UNKNOWN_ANALYTICS_SUBJECT },
): AnalyticsVerdict {
  const admission = telemetryAdmitted(
    'ANALYTICS',
    TELEMETRY_RELEASE_MANIFEST,
    presentTelemetryKeys(env),
  );
  if (!admission.admitted || event === undefined) {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not enabled in this release',
    );
  }
  return admitAnalyticsEvent(event, ctx, { env });
}
