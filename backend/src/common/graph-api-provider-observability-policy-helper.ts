/**
 * BPB-API-PROVIDER-OBSERVABILITY D2 - policy-input boundary (non-activating).
 *
 * One import surface for the feature-55 verdict functions. Everything
 * re-exported here is pure (no Prisma, no Nest, no clock) and grants no
 * authority: it enables no route, profile, provider or job. Services gather
 * facts from scoped queries and ask these functions for the verdict.
 *
 * Spec: features/feature-55-api-provider-observability.md (FR-001..FR-013).
 * Error codes added for this feature (PROVIDER.CALLBACK.*, ABUSE.BUDGET.*,
 * RELEASE.OPERATION.DISABLED) are registered in error-codes.ts; feature 53
 * owns the final registry freeze (LB-11).
 */
export {
  PROVIDER_CALLBACK_CATALOGUE,
  LEGACY_PROVIDER_CALLBACK_ENTRY_POINTS,
  findProviderOperationContract,
  providerContractGaps,
  resolveCallbackAdmission,
  type ProviderOperationContract,
} from '../integrations/provider-callback-contract.helper';
export {
  verifyProviderCallback,
  canonicalSignedBytes,
  constantTimeEqual,
  type ProviderRoutingCandidate,
  type ProviderCallbackVerdict,
} from '../integrations/provider-callback-verifier.helper';
export {
  decideReceipt,
  retainedResultFrom,
} from '../integrations/provider-callback-receipt.helper';
export {
  planBudgetChecks,
  budgetVerdict,
  degradedVerdict,
  budgetKeyHash,
  type BudgetRequest,
  type BudgetVerdict,
} from './abuse-budget/abuse-budget-policy.helper';
export {
  ABUSE_BUDGET_CONFIG,
  isApprovedBudgetConfig,
  budgetConfigStatus,
} from './abuse-budget/abuse-budget.config';
export {
  evaluateOperationEvidence,
  evaluateCompletionChain,
  evaluateCompletionIgnoringClaims,
  artifactDigest,
  CHAIN_LINK_KINDS,
  MANDATORY_EVIDENCE_KINDS,
  type ArtifactBinding,
  type EvidenceLink,
} from '../audit/api-provider-observability.helper';
export {
  PRODUCTION_SIGNAL_CATALOGUE,
  admitSignalLabels,
  signalCatalogueGaps,
  valueLooksSensitive,
} from '../audit/production-signal-catalogue.helper';

/** The D2 boundary never activates anything. */
export const API_PROVIDER_OBSERVABILITY_ACTIVATES = false as const;
