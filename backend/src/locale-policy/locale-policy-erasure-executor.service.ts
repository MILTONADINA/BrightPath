import { Injectable } from '@nestjs/common';
import type { ErasureCopyKind } from '../common/graph-locale-policy-policy-helper';

export type ErasureExecutionOutcome =
  { outcome: 'completed' } | { outcome: 'failed'; failure_class: string };

/**
 * Adapter boundary for erasing one copy (US-24.4, FR-014). Provider, cache,
 * device, search and backup copies are reached only through adapters; no live
 * provider key or call exists in this feature. Until an adapter for a copy kind
 * is configured and accepted, executing that copy answers `failed` with the
 * reason class `adapter_not_configured`, so the item stays visible and the case
 * can never be reported complete (SC-004). Tests supply their own stub.
 */
@Injectable()
export class LocalePolicyErasureExecutorService {
  execute(_item: {
    tenantId: string;
    organizationId: string;
    copyKind: ErasureCopyKind;
    copyRef: string;
    subjectRef: string;
  }): Promise<ErasureExecutionOutcome> {
    return Promise.resolve({
      outcome: 'failed',
      failure_class: 'adapter_not_configured',
    });
  }
}
