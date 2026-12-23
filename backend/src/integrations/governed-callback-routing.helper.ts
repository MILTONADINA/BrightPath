/**
 * Feature 55 GR-05: the routing candidates once published callback accounts are
 * laid over the legacy rows. A published route version decides its route, so its
 * legacy row is dropped; a published retirement leaves no candidate.
 */
import { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { GovernedCallbackRoutes } from './governed-callback-routes.helper';
import type { ProviderOperationContract } from './provider-callback-contract.helper';
import type { ProviderCallbackKeyPort } from './provider-callback-receipt.helper';
import {
  MAX_ROUTING_CANDIDATES,
  loadRoutingCandidates,
  resolveRoutingCandidates,
} from './provider-callback-routing.helper';
import {
  header,
  type ProviderRoutingCandidate,
} from './provider-callback-verifier.helper';

const logger = new Logger('ProviderCallback');

export async function loadGovernedRoutingCandidates(
  prisma: Pick<PrismaService, 'provider_callback_accounts'>,
  keys: ProviderCallbackKeyPort,
  contract: ProviderOperationContract,
  governed: GovernedCallbackRoutes,
  headers: Record<string, string | string[] | undefined>,
): Promise<ProviderRoutingCandidate[]> {
  // Narrow to the named account before the bound, so no other route crowds it
  // out. A contract with the header and a request without it matches nothing.
  const account = contract.headers.accountRef
    ? (header(headers, contract.headers.accountRef) ?? '')
    : undefined;
  const read = await loadRoutingCandidates(prisma, keys, contract);
  const legacy = read.filter(
    (c) => account === undefined || c.providerAccountRef === account,
  );
  const published = await governed(contract.providerOperation);
  const decided = new Set(
    published.map((p) => `${p.environment}|${p.providerAccountRef}`),
  );
  const admitted = published.filter(
    (p) =>
      p.enabled && (account === undefined || p.providerAccountRef === account),
  );
  const own = await resolveRoutingCandidates(
    keys,
    contract,
    admitted.slice(0, MAX_ROUTING_CANDIDATES).map((p) => ({
      tenant_id: p.tenantId,
      organization_id: p.organizationId,
      provider_account_ref: p.providerAccountRef,
      environment: p.environment,
      key_refs: p.keyRefs,
    })),
  );
  const all = [
    ...own,
    ...legacy.filter(
      (c) => !decided.has(`${c.environment}|${c.providerAccountRef}`),
    ),
  ];
  // The legacy read stops at the bound itself, so reaching it counts.
  if (
    admitted.length > MAX_ROUTING_CANDIDATES ||
    all.length > MAX_ROUTING_CANDIDATES ||
    read.length === MAX_ROUTING_CANDIDATES
  )
    logger.error(
      `callback routing for ${contract.providerOperation} reached the bound of ` +
        `${MAX_ROUTING_CANDIDATES} candidate routes; routes past it are not tried`,
    );
  return all.slice(0, MAX_ROUTING_CANDIDATES);
}
