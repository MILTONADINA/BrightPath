import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { PLATFORM_INVITED_CEILING_REF } from './platform-administrator-invitation.helper';

/**
 * What a provisioning intent stores of the bootstrap owner: a digest of the
 * invited contact's digest (column provider_subject_hash).
 */
export function bootstrapOwnerHashOfDigest(contactDigest: string): string {
  return createHash('sha256')
    .update(`bootstrap-owner-contact:v1:${contactDigest}`)
    .digest('hex');
}

export interface BootstrapOwnerAcceptance {
  tenantId: string;
  capabilityCeilingRef: string;
  contactDigest: string;
  ownerPersonId: string;
  now: Date;
}

type OwnerRecordTx = Pick<
  Prisma.TransactionClient,
  'tenant_provisioning_intents' | 'tenant_owner_records'
>;

/**
 * Feature 30 FR-075: inside the acceptance transaction. The person accepting a
 * school-administrator invitation is the owner of record only when the
 * invitation's contact is the one the tenant was provisioned for, and only
 * while the tenant has no record at all. Insert-or-nothing: a lost race must
 * not abort the acceptance.
 */
export async function recordBootstrapOwner(
  tx: OwnerRecordTx,
  accepted: BootstrapOwnerAcceptance,
): Promise<void> {
  if (accepted.capabilityCeilingRef !== PLATFORM_INVITED_CEILING_REF) return;
  const provisionedFor = await tx.tenant_provisioning_intents.findFirst({
    where: {
      tenant_id: accepted.tenantId,
      state: 'COMMITTED',
      provider_subject_hash: bootstrapOwnerHashOfDigest(accepted.contactDigest),
    },
    select: { id: true },
  });
  if (!provisionedFor) return;
  const recorded = await tx.tenant_owner_records.findFirst({
    where: { tenant_id: accepted.tenantId },
    select: { id: true },
  });
  if (recorded) return;
  await tx.tenant_owner_records.createMany({
    data: [
      {
        tenant_id: accepted.tenantId,
        owner_person_id: accepted.ownerPersonId,
        source: 'PROVISIONING_INVITATION',
        recorded_at: accepted.now,
      },
    ],
    skipDuplicates: true,
  });
}
