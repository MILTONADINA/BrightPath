import { randomUUID } from 'node:crypto';
import { Prisma, type PrismaClient } from '@prisma/client';

export type CustodyPrisma = Pick<
  PrismaClient | Prisma.TransactionClient,
  'security_audit_events' | 'profiles' | 'public_users'
>;

export interface ProvisioningCleanupClaim {
  id: string;
  tenantId: string;
  userId: string;
  token: string;
}

/**
 * Non-expiring, exclusive ownership. The database trigger serializes the CAS
 * with every profile/public-user attachment, including non-staff writers.
 * Lost acknowledgements leave the claim quarantined; never steal a claim while
 * its provider request may still be in flight.
 */
export async function claimProvisioningCleanup(
  prisma: CustodyPrisma,
  id: string,
  tenantId: string,
  userId: string,
  metadata: Prisma.JsonValue | null,
): Promise<ProvisioningCleanupClaim> {
  if (
    !metadata ||
    typeof metadata !== 'object' ||
    Array.isArray(metadata) ||
    metadata.schema_version !== 1 ||
    metadata.identity_custody !== 'verified' ||
    metadata.auth_user_id !== userId
  )
    throw new Error('Provisioning identity custody is not verified');
  const token = randomUUID();
  const claimed = await prisma.security_audit_events.updateMany({
    where: {
      id,
      tenant_id: tenantId,
      event_type: {
        in: ['account_provisioning_attempt', 'provisioning_cleanup_required'],
      },
      resolved: false,
      provisioning_cleanup_claim: null,
      provisioning_identity_attached: false,
      metadata: { equals: metadata },
    },
    data: { provisioning_cleanup_claim: token },
  });
  if (claimed.count !== 1)
    throw new Error('Provisioning cleanup claim refused');
  return { id, tenantId, userId, token };
}

/** Call immediately before each destructive provider call and domain phase. */
export async function assertProvisioningCleanupClaim(
  prisma: Pick<CustodyPrisma, 'security_audit_events'>,
  claim: ProvisioningCleanupClaim,
): Promise<void> {
  const held = await prisma.security_audit_events.findFirst({
    where: {
      id: claim.id,
      tenant_id: claim.tenantId,
      event_type: {
        in: ['account_provisioning_attempt', 'provisioning_cleanup_required'],
      },
      resolved: false,
      provisioning_cleanup_claim: claim.token,
      provisioning_identity_attached: false,
      AND: [
        { metadata: { path: ['schema_version'], equals: 1 } },
        { metadata: { path: ['auth_user_id'], equals: claim.userId } },
        { metadata: { path: ['identity_custody'], equals: 'verified' } },
      ],
    },
    select: { id: true },
  });
  if (!held) throw new Error('Provisioning cleanup claim lost');
}

/** Same-row CAS inside the attachment transaction, not an absence preflight. */
export async function fenceProvisioningIdentityAttachment(
  prisma: Pick<CustodyPrisma, 'security_audit_events'>,
  userId: string,
  tenantId: string,
): Promise<void> {
  const attempts = await prisma.security_audit_events.findMany({
    where: {
      tenant_id: tenantId,
      event_type: {
        in: ['account_provisioning_attempt', 'provisioning_cleanup_required'],
      },
      metadata: { path: ['auth_user_id'], equals: userId },
    },
    select: { id: true, tenant_id: true },
    take: 101,
  });
  if (attempts.length > 100)
    throw new Error('Provisioning custody reconciliation required');
  for (const attempt of attempts) {
    const attached = await prisma.security_audit_events.updateMany({
      where: {
        id: attempt.id,
        tenant_id: attempt.tenant_id,
        event_type: {
          in: ['account_provisioning_attempt', 'provisioning_cleanup_required'],
        },
        metadata: { path: ['auth_user_id'], equals: userId },
        provisioning_cleanup_claim: null,
      },
      data: { provisioning_identity_attached: true },
    });
    if (attached.count !== 1)
      throw new Error('Provisioning identity is held for cleanup');
  }
  // The database trigger additionally fences identity-global attempts (including
  // other tenants and rows created after this read) against the same CAS.
}
