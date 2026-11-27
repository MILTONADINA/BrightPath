import {
  type OperationSeparationDecision,
  type ProviderEnvironment,
  type ProviderOperationDecisionFacts,
  admitProviderOperation,
} from '../common/graph-provider-money-messages-identity-policy-helper';

/**
 * FR-015 / US-75.5 (authentication): a provider-owned identity factor is
 * admitted through the SAME exact-operation rule as finance and messaging.
 * Factor types are not a closed list here: SECURITY_SPEC 1.6 makes the release
 * profile name them, so the factor id is compared exactly and an approval for
 * one factor never admits a sibling factor of the same provider.
 *
 * NestJS never verifies a factor itself (SEC-AUTH-AC-001); this verdict only
 * decides whether the provider factor operation may be offered at all.
 */
export interface AuthFactorAdmissionInput {
  tenantId: string;
  organizationId: string;
  factor: string;
  provider: string;
  accountRef: string;
  environment: ProviderEnvironment;
  country: string;
}

const FACTOR_ID = /^[a-z][a-z0-9_]{1,39}$/;

export function admitAuthFactor(
  input: AuthFactorAdmissionInput,
  decisions: readonly ProviderOperationDecisionFacts[],
  now: Date,
): OperationSeparationDecision {
  if (!FACTOR_ID.test(input.factor)) {
    return { outcome: 'deny', reason: 'operation_not_admitted' };
  }
  return admitProviderOperation(
    {
      key: { family: 'IDENTITY', operation: input.factor },
      tenantId: input.tenantId,
      organizationId: input.organizationId,
      provider: input.provider,
      accountRef: input.accountRef,
      environment: input.environment,
      country: input.country.toUpperCase(),
      currency: null,
    },
    decisions,
    now,
  );
}
