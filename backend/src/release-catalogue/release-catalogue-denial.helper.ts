import type { Logger } from '@nestjs/common';
import type { CatalogueGateVerdict } from './release-catalogue-gate.helper';

const MAX_REPORT_ONLY_BINDINGS = 2_000;

/**
 * Feature 39 denial signal (`operation_gate_denied_total`). Payload-free: the
 * binding is a route template, never a concrete path, id or body. In a
 * report-only runtime each binding is logged once (the inventory of unmapped
 * bindings the Rollout asks for) so development logs are not flooded; in a
 * release-restricted runtime every denial is logged.
 */
export class CatalogueDenialReporter {
  private readonly reported = new Set<string>();

  constructor(private readonly logger: Pick<Logger, 'warn'>) {}

  report(
    binding: string | null,
    verdict: CatalogueGateVerdict,
    restricted: boolean,
  ): void {
    if (verdict.allow) return;
    const key = `${binding ?? 'UNRESOLVED'}|${verdict.reason}`;
    if (!restricted) {
      if (
        this.reported.has(key) ||
        this.reported.size >= MAX_REPORT_ONLY_BINDINGS
      )
        return;
      this.reported.add(key);
    }
    this.logger.warn(
      `operation_gate_denied_total{class=${verdict.operation_class},reason=${verdict.reason}} binding=${binding ?? 'UNRESOLVED'}`,
    );
  }
}
