import {
  Inject,
  Injectable,
  Logger,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import {
  EmissionVerdict,
  SignalDefinition,
  SignalEmission,
  SignalHealth,
  SignalInventoryReview,
  SloVerdict,
  admitEmission,
  assertSignalInventoryShape,
  evaluateSignalHealth,
  evaluateSlo,
} from './telemetry-inventory.helper';
import { TELEMETRY_SIGNAL_INVENTORY } from './telemetry-signal-inventory';

/** Injection token for a reviewed signal inventory (specs inject fixtures). */
export const TELEMETRY_SIGNAL_DEFINITIONS = 'TELEMETRY_SIGNAL_DEFINITIONS';

/**
 * SLO success-ratio targets per signal. EMPTY: targets are set under
 * OPS-ALERTING-001 / OWNER-OPS-001 and none is approved, so every SLO reads
 * UNKNOWN(NO_TARGET) rather than an invented "met".
 */
export const TELEMETRY_SLO_TARGETS: Readonly<Record<string, number>> = {};

export type SignalSloView =
  SloVerdict | { readonly state: 'UNKNOWN'; readonly reason: 'NO_TARGET' };

export interface SignalHealthView {
  readonly signal: string;
  readonly journey: string;
  readonly inventory: 'READY' | 'INCOMPLETE';
  readonly missingFields: readonly string[];
  readonly health: SignalHealth;
  readonly slo: SignalSloView;
}

export interface SignalSnapshotOptions {
  /** False during a telemetry outage: every signal then reads MISSING. */
  readonly telemetryAvailable?: boolean;
  readonly targets?: Readonly<Record<string, number>>;
}

interface Observation {
  lastSeenAt: Date;
  windowStartedAt: Date;
  successes: number;
  total: number;
}

/**
 * Feature 83 FR-003 / US-83.1 (BP-OPS-TELEMETRY-001): missing-signal and SLO
 * evaluation over the reviewed signal inventory. A missing signal, an
 * INCOMPLETE inventory entry, a telemetry outage or an absent target never
 * reports a healthy SLO; each missing signal emits one bounded
 * `signal_missing` log line carrying owner and runbook (no identifiers).
 * Observations are per instance and windowed by the signal's own
 * missing-signal period; nothing is persisted.
 */
@Injectable()
export class TelemetrySignalHealthService implements OnModuleInit {
  private readonly logger = new Logger(TelemetrySignalHealthService.name);
  private readonly definitions: readonly SignalDefinition[];
  private readonly observations = new Map<string, Observation>();
  private review: SignalInventoryReview | null = null;

  constructor(
    @Optional()
    @Inject(TELEMETRY_SIGNAL_DEFINITIONS)
    definitions?: readonly SignalDefinition[],
  ) {
    this.definitions = definitions ?? TELEMETRY_SIGNAL_INVENTORY;
  }

  /** FR-001 / FR-002: fail closed at module start on a structural defect. */
  onModuleInit(): void {
    this.reviewed();
  }

  /** Admits one emission for a READY signal; anything else is dropped. */
  record(emission: SignalEmission, now: Date): EmissionVerdict {
    const verdict = admitEmission(emission, this.reviewed().ready);
    if (!verdict.ok) {
      this.logger.log(
        JSON.stringify({
          metric: 'telemetry_dropped_total',
          kind: 'OPERATIONAL',
        }),
      );
      return verdict;
    }
    const def = this.reviewed().ready.find((d) => d.name === emission.signal);
    const windowMs = (def?.missingAfterSeconds ?? 0) * 1000;
    const prev = this.observations.get(emission.signal);
    const obs: Observation =
      prev && now.getTime() - prev.windowStartedAt.getTime() <= windowMs
        ? prev
        : { lastSeenAt: now, windowStartedAt: now, successes: 0, total: 0 };
    obs.lastSeenAt = now;
    obs.total += 1;
    if (emission.outcome === 'SUCCESS') obs.successes += 1;
    this.observations.set(emission.signal, obs);
    return verdict;
  }

  /** One view per inventoried signal, READY or not (bounded by the inventory). */
  snapshot(now: Date, options: SignalSnapshotOptions = {}): SignalHealthView[] {
    const review = this.reviewed();
    const targets = options.targets ?? TELEMETRY_SLO_TARGETS;
    const available = options.telemetryAvailable ?? true;
    return this.definitions.map((def) => {
      const missingFields =
        review.incomplete.find((i) => i.signal === def.name)?.missingFields ??
        [];
      const ready = missingFields.length === 0;
      const obs = this.observations.get(def.name);
      const health: SignalHealth =
        ready && available
          ? evaluateSignalHealth(def, obs?.lastSeenAt ?? null, now)
          : {
              state: 'MISSING',
              owner: def.owner,
              runbook: def.runbook,
              lastSeenAt: obs?.lastSeenAt ?? null,
            };
      if (health.state === 'MISSING') this.alertMissing(def);
      return {
        signal: def.name,
        journey: def.journey,
        inventory: ready ? 'READY' : 'INCOMPLETE',
        missingFields,
        health,
        slo: this.slo(health, obs, targets[def.name]),
      };
    });
  }

  private slo(
    health: SignalHealth,
    obs: Observation | undefined,
    target: number | undefined,
  ): SignalSloView {
    if (health.state === 'MISSING') return evaluateSlo(health, 0, 0, 1);
    if (target === undefined || !(target >= 0 && target <= 1)) {
      return { state: 'UNKNOWN', reason: 'NO_TARGET' };
    }
    return evaluateSlo(health, obs?.successes ?? 0, obs?.total ?? 0, target);
  }

  private alertMissing(def: SignalDefinition): void {
    this.logger.warn(
      JSON.stringify({
        metric: 'signal_missing',
        signal: def.name,
        owner: def.owner,
        runbook: def.runbook,
      }),
    );
  }

  private reviewed(): SignalInventoryReview {
    if (this.review === null) {
      this.review = assertSignalInventoryShape(this.definitions);
    }
    return this.review;
  }
}
