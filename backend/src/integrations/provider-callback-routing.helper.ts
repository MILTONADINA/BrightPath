/**
 * Feature 55 - server-held callback routing (Data Ownership: server-derived
 * routing; closed catalogue class PROVIDER_CALLBACK_ROUTING).
 *
 * This is the one deliberately cross-tenant lookup: before authentication the
 * tenant is unknown, so the candidates are the ENABLED mapping rows for the
 * exact provider operation (and the account the request names, where the
 * contract has one), bounded to 100. The verifier then picks the single
 * row whose key verifies the signed bytes; the sender never names a tenant.
 * Every follow-on read or write is predicated on that row's tenant_id.
 */
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { ProviderOperationContract } from './provider-callback-contract.helper';
import type { ProviderCallbackKeyPort } from './provider-callback-receipt.helper';
import type { ProviderRoutingCandidate } from './provider-callback-verifier.helper';

export const MAX_ROUTING_CANDIDATES = 100;

export async function loadRoutingCandidates(
  prisma: Pick<PrismaService, 'provider_callback_accounts'>,
  keys: ProviderCallbackKeyPort,
  contract: ProviderOperationContract,
  account?: string,
  take: number = MAX_ROUTING_CANDIDATES,
): Promise<ProviderRoutingCandidate[]> {
  const rows = await prisma.provider_callback_accounts.findMany({
    where: {
      provider_operation: contract.providerOperation,
      enabled: true,
      ...(account === undefined ? {} : { provider_account_ref: account }),
    },
    select: {
      tenant_id: true,
      organization_id: true,
      provider_account_ref: true,
      environment: true,
      key_refs: true,
    },
    orderBy: { id: 'asc' },
    take,
  });
  return resolveRoutingCandidates(keys, contract, rows);
}

export interface RoutingAccountRow {
  tenant_id: string;
  organization_id: string | null;
  provider_account_ref: string;
  environment: string;
  key_refs: string[];
}

/** A row becomes a candidate only when at least one of its keys resolves. */
export async function resolveRoutingCandidates(
  keys: ProviderCallbackKeyPort,
  contract: ProviderOperationContract,
  rows: RoutingAccountRow[],
): Promise<ProviderRoutingCandidate[]> {
  const out: ProviderRoutingCandidate[] = [];
  for (const row of rows) {
    if (row.environment !== 'sandbox' && row.environment !== 'production')
      continue;
    const resolved = await keys.resolveKeys(
      contract.providerOperation,
      row.provider_account_ref,
      row.environment,
      row.key_refs.slice(0, contract.maxActiveKeys),
    );
    if (resolved.length === 0) continue;
    out.push({
      tenantId: row.tenant_id,
      organizationId: row.organization_id,
      providerAccountRef: row.provider_account_ref,
      environment: row.environment,
      keys: resolved,
    });
  }
  return out;
}

export function isPrismaUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
