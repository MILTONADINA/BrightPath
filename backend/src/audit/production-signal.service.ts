import { Injectable, Logger } from '@nestjs/common';
import {
  admitSignalLabels,
  findSignalClass,
  PRODUCTION_SIGNAL_CATALOGUE,
  signalCardinalityBound,
} from './production-signal-catalogue.helper';

export interface ProductionSignalSeries {
  name: string;
  labels: Record<string, string>;
  count: number;
  sum: number;
  max: number;
}

/**
 * Feature 55 FR-011 - redacted, bounded-cardinality production signals.
 *
 * Emission goes to the structured log (Vercel logs, LB-26: one-day retention,
 * no drain) and to an in-instance aggregate used by the control-plane
 * snapshot. Only catalogued signals with allowlisted label values are
 * accepted; anything else is dropped and counted, never logged verbatim.
 * The snapshot is per instance: it is a signal, not a durable record.
 */
@Injectable()
export class ProductionSignalService {
  private readonly logger = new Logger('ProductionSignal');
  private readonly series = new Map<string, ProductionSignalSeries>();
  private refused = 0;

  record(
    name: string,
    labels: Record<string, string> = {},
    value = 1,
  ): boolean {
    const admitted = admitSignalLabels(name, labels);
    const signal = findSignalClass(name);
    if (!admitted || !signal || !Number.isFinite(value)) {
      this.refused += 1;
      return false;
    }
    const key = `${name}|${Object.keys(admitted)
      .sort()
      .map((k) => `${k}=${admitted[k]}`)
      .join(',')}`;
    let entry = this.series.get(key);
    if (!entry) {
      if (this.countFor(name) >= signalCardinalityBound(signal)) {
        this.refused += 1;
        return false;
      }
      entry = { name, labels: admitted, count: 0, sum: 0, max: 0 };
      this.series.set(key, entry);
    }
    entry.count += 1;
    entry.sum += value;
    entry.max = Math.max(entry.max, value);
    this.logger.log(JSON.stringify({ signal: name, ...admitted, value }));
    return true;
  }

  /** Aggregates only, in catalogue order, with owner and runbook. */
  snapshot(): {
    signals: Array<ProductionSignalSeries & { owner: string; runbook: string }>;
    refused_total: number;
  } {
    const signals: Array<
      ProductionSignalSeries & { owner: string; runbook: string }
    > = [];
    for (const signal of PRODUCTION_SIGNAL_CATALOGUE) {
      for (const entry of this.series.values()) {
        if (entry.name !== signal.name) continue;
        signals.push({
          ...entry,
          labels: { ...entry.labels },
          owner: signal.owner,
          runbook: signal.runbook,
        });
      }
    }
    return { signals, refused_total: this.refused };
  }

  private countFor(name: string): number {
    let n = 0;
    for (const entry of this.series.values()) if (entry.name === name) n += 1;
    return n;
  }
}
