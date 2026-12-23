/**
 * Feature 55 GR-05: the routing candidates once published callback accounts are
 * laid over the legacy rows. A published route version decides its route, so its
 * legacy row is dropped; a published retirement leaves no candidate.
 */
import type { PrismaService } from '../prisma/prisma.service';
import type { GovernedCallbackRoutes } from './governed-callback-routes.helper';
import type { ProviderOperationContract } from './provider-callback-contract.helper';
import type { ProviderCallbackKeyPort } from './provider-callback-receipt.helper';
import {
  MAX_ROUTING_CANDIDATES,
  loadRoutingCandidates,
  resolveRoutingCandidates,
} from './provider-callback-routing.helper';
import type { ProviderRoutingCandidate } from './provider-callback-verifier.helper';

export async function loadGovernedRoutingCandidates(
  prisma: Pick<PrismaService, 'provider_callback_accounts'>,
  keys: ProviderCallbackKeyPort,
  contract: ProviderOperationContract,
  governed: GovernedCallbackRoutes,
): Promise<ProviderRoutingCandidate[]> {
  const legacy = await loadRoutingCandidates(prisma, keys, contract);
  const published = await governed(contract.providerOperation);
  const decided = new Set(
    published.map((p) => `${p.environment}|${p.providerAccountRef}`),
  );
  const own = await resolveRoutingCandidates(
    keys,
    contract,
    published
      .filter((p) => p.enabled)
      .slice(0, MAX_ROUTING_CANDIDATES)
      .map((p) => ({
        tenant_id: p.tenantId,
        organization_id: p.organizationId,
        provider_account_ref: p.providerAccountRef,
        environment: p.environment,
        key_refs: p.keyRefs,
      })),
  );
  return [
    ...own,
    ...legacy.filter(
      (c) => !decided.has(`${c.environment}|${c.providerAccountRef}`),
    ),
  ].slice(0, MAX_ROUTING_CANDIDATES);
}
