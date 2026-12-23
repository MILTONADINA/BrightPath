import type { PrismaService } from '../prisma/prisma.service';
import { governedPublicationCurrent } from './finance-governance-store.helper';
import {
  type SeparatedOperation,
  SEPARATED_OPERATIONS,
} from '../common/graph-provider-money-messages-identity-policy-helper';

/**
 * Feature 75 API Requirements (GET /finance/settings/{mpesa,stripe,gateways}):
 * the redacted gateway view gains the admission status of each separated
 * operation (PROMPT, PAYOUT, MANDATE, TOKENIZE) for that provider.
 *
 * Returns only operation names, a boolean and the leaf-school ids that hold a
 * CURRENT exact decision. No account reference, evidence digest, decision id
 * or secret is returned. A collection or refund decision is never counted:
 * only the four separated operations are read.
 */
export interface GatewayOperationAdmission {
  admitted: boolean;
  organization_ids: string[];
}

export type GatewayOperationAdmissionStatus = Record<
  SeparatedOperation,
  GatewayOperationAdmission
>;

/** Bounded read: at most this many current decision rows per provider. */
const ADMISSION_STATUS_READ_LIMIT = 100;

/** Gateway slug -> decision provider id (lowercase vocabulary of the DTO). */
const DECISION_PROVIDER_FOR_GATEWAY: Readonly<Record<string, string>> = {
  mpesa: 'mpesa',
  mtn: 'mtn',
  airtel: 'airtel',
  stripe: 'stripe',
  paystack: 'paystack',
  flutterwave: 'flutterwave',
};

export function emptyAdmissionStatus(): GatewayOperationAdmissionStatus {
  return Object.fromEntries(
    SEPARATED_OPERATIONS.map((op) => [
      op,
      { admitted: false, organization_ids: [] },
    ]),
  ) as unknown as GatewayOperationAdmissionStatus;
}

/** Pure fold of current decision rows into the per-operation status. */
export function foldAdmissionStatus(
  rows: readonly { operation: string; organization_id: string }[],
): GatewayOperationAdmissionStatus {
  const status = emptyAdmissionStatus();
  for (const row of rows) {
    const entry = status[row.operation as SeparatedOperation];
    if (!entry) continue;
    if (!entry.organization_ids.includes(row.organization_id)) {
      entry.organization_ids.push(row.organization_id);
    }
    entry.admitted = true;
  }
  for (const op of SEPARATED_OPERATIONS) status[op].organization_ids.sort();
  return status;
}

/**
 * Tenant-wide aggregate for the settings routes. Those routes assert a
 * TENANT-WIDE finance role before reaching the service
 * (assertTenantWideOrganizationScope), so the school dimension is reported per
 * row rather than filtered; tenant_id is always predicated. Cash, bank and
 * unknown gateways have no provider operations and report all-false.
 */
export async function gatewayOperationAdmissionStatus(
  prisma: Pick<PrismaService, 'provider_operation_decisions' | '$queryRaw'>,
  tenantId: string,
  gateway: string,
  now: Date = new Date(),
): Promise<GatewayOperationAdmissionStatus> {
  const provider = DECISION_PROVIDER_FOR_GATEWAY[gateway];
  if (!provider) return emptyAdmissionStatus();
  const rows = await prisma.provider_operation_decisions.findMany({
    where: {
      tenant_id: tenantId,
      family: 'MONEY',
      operation: { in: [...SEPARATED_OPERATIONS] },
      provider,
      OR: [{ revoked_at: null }, { revoked_at: { gt: now } }],
      valid_from: { lte: now },
      valid_to: { gt: now },
    },
    select: {
      operation: true,
      organization_id: true,
      governance_version_id: true,
    },
    orderBy: [{ organization_id: 'asc' }, { id: 'asc' }],
    take: ADMISSION_STATUS_READ_LIMIT,
  });
  const current = [];
  for (const row of rows) {
    if (
      !row.governance_version_id ||
      (await governedPublicationCurrent(
        prisma,
        tenantId,
        row.organization_id,
        row.governance_version_id,
        now,
      ))
    )
      current.push(row);
  }
  return foldAdmissionStatus(current);
}
