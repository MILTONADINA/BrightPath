/**
 * Feature 42 FR-019 / FR-020 / US-42.8: portal session-replay controller.
 *
 * Default OFF. This module loads no replay SDK, performs no dynamic import
 * and makes no network request of its own. The only way anything leaves the
 * page is a `ReplayCaptureSink` handed in by a caller, and no replay provider
 * is approved, so the repository ships no sink implementation: without a sink
 * the provider counts as unavailable and every event is denied.
 *
 * Every capture and every flush re-evaluates the CURRENT policy and context,
 * so a consent withdrawal, kill switch or provider outage known at flush time
 * sends nothing; `withdrawConsent()` and `kill()` drop queued replay at once.
 * Operational counters and crash diagnostics are untouched by this controller.
 */
import {
  DEFAULT_REPLAY_CONTEXT,
  DEFAULT_REPLAY_POLICY,
  decideSurfaceReplayCapture,
  inventoryEnabled,
  redactReplayFields,
  type ReplayCandidate,
  type ReplayContext,
  type ReplayDecision,
  type ReplayPolicy,
} from './replay-policy';
import {
  REPLAY_PRIVACY_SIGNALS,
  type ReplayDenial,
  type ReplayPrivacySignal,
  type ReplayVariant,
  type TelemetryInventory,
} from './replay-vocabulary';

/** Bounded so a misbehaving surface can never grow memory without limit. */
export const REPLAY_QUEUE_LIMIT = 100;

export interface ReplayQueuedEvent {
  readonly variant: ReplayVariant;
  readonly surface: string;
  readonly eventType: string;
  readonly contentKind: ReplayCandidate['contentKind'];
  readonly record: Readonly<Record<string, unknown>>;
}

/**
 * Capture sink contract. Intentionally has NO implementation in the
 * repository: a provider adapter may only be added after a replay provider is
 * approved (open question in the feature-42 stage notes).
 */
export interface ReplayCaptureSink {
  send(events: readonly ReplayQueuedEvent[]): void;
}

/**
 * Privacy signal. It carries only the denial vocabulary and the variant: never
 * the surface path, event type, field names or payload that was denied.
 */
export interface ReplaySignalDetail {
  readonly signal: ReplayPrivacySignal;
  readonly reason: ReplayDenial;
  readonly variant: ReplayVariant | null;
  readonly inventory: TelemetryInventory | null;
  readonly action: 'CAPTURE_DENIED' | 'ENABLE_REFUSED';
}

export type ReplaySignalListener = (detail: ReplaySignalDetail) => void;

export interface SessionReplayControllerOptions {
  readonly policy?: ReplayPolicy;
  readonly context?: ReplayContext;
  readonly sink?: ReplayCaptureSink | null;
  readonly onSignal?: ReplaySignalListener;
  /** Seeded-canary crash scrub proof; crash diagnostics stay off without it. */
  readonly crashScrubProven?: boolean;
}

export type ReplayCaptureResult = ReplayDecision & { readonly queued: boolean };

export function signalForDenial(reason: ReplayDenial): ReplayPrivacySignal {
  if (reason === 'SENSITIVE_CANARY')
    return REPLAY_PRIVACY_SIGNALS.EXTERNAL_DISCLOSURE_DENIED;
  if (reason === 'EVENT_NOT_IN_INVENTORY')
    return REPLAY_PRIVACY_SIGNALS.EVENT_SCHEMA_DENIED;
  return REPLAY_PRIVACY_SIGNALS.CAPTURE_DENIED;
}

export class SessionReplayController {
  #policy: ReplayPolicy;
  #context: ReplayContext;
  readonly #sink: ReplayCaptureSink | null;
  readonly #onSignal: ReplaySignalListener;
  readonly #crashScrubProven: boolean;
  #queue: ReplayQueuedEvent[] = [];

  constructor(options: SessionReplayControllerOptions = {}) {
    this.#policy = options.policy ?? DEFAULT_REPLAY_POLICY;
    this.#context = options.context ?? DEFAULT_REPLAY_CONTEXT;
    this.#sink = options.sink ?? null;
    this.#onSignal = options.onSignal ?? (() => undefined);
    this.#crashScrubProven = options.crashScrubProven ?? false;
  }

  get queuedCount(): number {
    return this.#queue.length;
  }

  get killSwitchOn(): boolean {
    return this.#policy.killSwitch;
  }

  get retentionDays(): number | null {
    return this.#policy.retentionDays;
  }

  /** Effective context: no sink means the provider is unavailable. */
  #effectiveContext(): ReplayContext {
    return {
      consent: this.#context.consent,
      providerAvailable: this.#context.providerAvailable && this.#sink !== null,
    };
  }

  #emit(
    reason: ReplayDenial,
    variant: ReplayVariant | null,
    inventory: TelemetryInventory | null,
    action: ReplaySignalDetail['action'],
  ): void {
    try {
      this.#onSignal({
        signal: action === 'ENABLE_REFUSED'
          ? REPLAY_PRIVACY_SIGNALS.CAPTURE_DENIED
          : signalForDenial(reason),
        reason,
        variant,
        inventory,
        action,
      });
    } catch {
      // A failing listener must never turn a denial into a capture.
    }
  }

  /** Decide one candidate; an admitted event is redacted and queued. */
  capture(candidate: ReplayCandidate): ReplayCaptureResult {
    const decision = decideSurfaceReplayCapture(
      this.#policy,
      this.#effectiveContext(),
      candidate,
    );
    if (!decision.capture) {
      this.#emit(decision.reason, candidate.variant, null, 'CAPTURE_DENIED');
      return { ...decision, queued: false };
    }
    if (this.#queue.length >= REPLAY_QUEUE_LIMIT)
      return { ...decision, queued: false };
    this.#queue.push({
      variant: candidate.variant,
      surface: candidate.surface,
      eventType: candidate.eventType,
      contentKind: candidate.contentKind,
      record: redactReplayFields(this.#policy, candidate.record),
    });
    return { ...decision, queued: true };
  }

  /**
   * Enable attempt for any inventory. Approval of one inventory is never
   * borrowed by another; a refusal emits `privacy_capture_denied` with
   * action ENABLE_REFUSED so the caller's audit sink records it.
   */
  requestInventory(inventory: TelemetryInventory): boolean {
    const enabled = inventoryEnabled(
      this.#policy,
      inventory,
      this.#crashScrubProven,
    );
    if (!enabled) {
      const reason: ReplayDenial =
        this.#policy.killSwitch && inventory !== 'OPERATIONAL_COUNTERS'
          ? 'KILL_SWITCH'
          : 'NOT_APPROVED';
      this.#emit(reason, null, inventory, 'ENABLE_REFUSED');
    }
    return enabled;
  }

  grantConsent(): void {
    this.#context = { ...this.#context, consent: 'GRANTED' };
  }

  /** Known withdrawal: replay stops and queued replay is dropped at once. */
  withdrawConsent(): void {
    this.#context = { ...this.#context, consent: 'WITHDRAWN' };
    this.#queue = [];
  }

  /** Replay's own kill switch; it never touches counters or crash reports. */
  kill(): void {
    this.#policy = { ...this.#policy, killSwitch: true };
    this.#queue = [];
  }

  setProviderAvailable(available: boolean): void {
    this.#context = { ...this.#context, providerAvailable: available };
  }

  /**
   * Empties the queue and hands only still-admissible events to the sink.
   * Returns the number sent; zero whenever no sink exists.
   */
  flush(): number {
    const pending = this.#queue;
    this.#queue = [];
    const context = this.#effectiveContext();
    const admissible = pending.filter(
      (event) =>
        decideSurfaceReplayCapture(this.#policy, context, event).capture,
    );
    if (this.#sink === null || admissible.length === 0) return 0;
    this.#sink.send(admissible);
    return admissible.length;
  }
}

/** Process-wide default: OFF, no sink, nothing captured. */
export const sessionReplay = new SessionReplayController();
