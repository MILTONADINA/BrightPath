import type { Prisma } from '@prisma/client';

export const PROVISIONING_TRIAL = Symbol('PROVISIONING_TRIAL');

/** Ledger BM-262: starts the one free trial of a school being provisioned, on
 * the provisioning transaction. */
export type ProvisioningTrial = (
  tx: Prisma.TransactionClient,
  input: { tenantId: string; organizationId: string; operatorId: string },
) => Promise<void>;
