import { Injectable } from '@nestjs/common';
import type { ProviderHealth } from '../../common/graph-workflow-account-release-recovery-policy-helper';

/**
 * Feature 93 provider-neutral health port. No provider is named
 * (OWNER-PROVIDER-001) and no live keys exist, so this adapter answers
 * 'unknown', which the past-due decision treats as an outage (fail-closed).
 * A sandbox/real adapter replaces it only through an approved provider row.
 */
@Injectable()
export class SaasProviderHealthAdapter {
  health(_tenantId: string): Promise<ProviderHealth> {
    return Promise.resolve('unknown');
  }
}
