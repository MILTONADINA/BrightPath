import { Injectable } from '@nestjs/common';

/**
 * Feature 20 FR-012 (BP-ICT-INTEGRATION-ADMIN-001): the ONLY path through which
 * an approved integration configuration change could reach a provider.
 *
 * O-20-1 (decided 2026-10-09): no provider account is configured through the
 * product; provider accounts and secrets are configured only through the
 * deployment secret stores by the owner. The bound implementation is
 * therefore {@link DisabledIctIntegrationProviderAdapter}, which performs no
 * call and holds no key. The input carries opaque references only, never a
 * credential.
 */
export const ICT_INTEGRATION_PROVIDER_ADAPTER =
  'ICT_INTEGRATION_PROVIDER_ADAPTER';

export interface IctIntegrationApplyInput {
  tenantId: string;
  organizationId: string;
  changeId: string;
  providerAccountRef: string;
  environment: string;
  configurationRef: string;
}

export type IctIntegrationApplyOutcome =
  | { outcome: 'APPLIED'; providerReceiptRef: string }
  | { outcome: 'DISABLED' };

export interface IctIntegrationProviderAdapter {
  applyConfiguration(
    input: IctIntegrationApplyInput,
  ): Promise<IctIntegrationApplyOutcome>;
}

/** Production binding: refuses every effect, calls nothing. */
@Injectable()
export class DisabledIctIntegrationProviderAdapter
  implements IctIntegrationProviderAdapter
{
  applyConfiguration(): Promise<IctIntegrationApplyOutcome> {
    return Promise.resolve({ outcome: 'DISABLED' });
  }
}

/**
 * Sandbox implementation for behaviour tests only. It is never bound by a
 * module, performs no network call and records the opaque inputs it received.
 */
export class SandboxIctIntegrationProviderAdapter
  implements IctIntegrationProviderAdapter
{
  readonly received: IctIntegrationApplyInput[] = [];

  applyConfiguration(
    input: IctIntegrationApplyInput,
  ): Promise<IctIntegrationApplyOutcome> {
    this.received.push({ ...input });
    return Promise.resolve({
      outcome: 'APPLIED',
      providerReceiptRef: `sandbox:${input.changeId}`,
    });
  }
}
