import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertDurableCreationProof } from './provisioning-identity-ownership.helper';
import { provisioningIdentityIsUnattached } from '../common/provisioning-saga.helper';
import {
  type AttemptEvent,
  type AttemptMetadata,
  PROVISIONING_ATTEMPT_EVENT,
  PROVISIONING_CLEANUP_EVENT,
} from './provisioning-attempt-reconciliation.helper';

export function json(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

/** Saga cleanup cannot bypass custody by starting directly at the final worker. */
export async function assertProvisioningCleanupCustody(
  prisma: PrismaService,
  metadata: Prisma.JsonValue | null,
  authUserId: string,
): Promise<void> {
  if (
    !metadata ||
    typeof metadata !== 'object' ||
    Array.isArray(metadata) ||
    metadata.schema_version !== 1 ||
    metadata.identity_custody !== 'verified' ||
    !(await provisioningIdentityIsUnattached(prisma, authUserId))
  )
    throw new Error('Provisioning identity custody is not verified');
}

/** Hands an attempt with a created auth identity to the cleanup saga. */
export async function delegateAttemptCleanup(
  prisma: PrismaService,
  event: AttemptEvent,
  metadata: AttemptMetadata,
  authUserId: string,
): Promise<void> {
  assertDurableCreationProof(metadata, event.id, authUserId);
  // A marker is correlation, not custody. Recheck even a previously verified
  // identity: a late collision or a failed quarantine write may have intervened.
  if (
    metadata.identity_custody === 'conflict' ||
    !(await provisioningIdentityIsUnattached(prisma, authUserId))
  ) {
    throw new Error('Provisioning identity custody is not verified');
  }

  const changed = await prisma.security_audit_events.updateMany({
    where: {
      id: event.id,
      tenant_id: event.tenant_id,
      event_type: PROVISIONING_ATTEMPT_EVENT,
      resolved: false,
      AND: [
        { metadata: { path: ['owner_token'], equals: metadata.owner_token } },
        { metadata: { path: ['stage'], equals: metadata.stage } },
      ],
    },
    data: {
      event_type: PROVISIONING_CLEANUP_EVENT,
      severity: 'high',
      description:
        'Provisioned account cleanup requires completion or reconciliation',
      metadata: json({
        ...metadata,
        auth_user_id: authUserId,
        identity_custody: 'verified',
        resources: metadata.expected_resources,
        stage: 'cleanup_pending',
        updated_at: new Date().toISOString(),
      }),
      updated_at: new Date(),
    },
  });
  if (changed.count !== 1) throw new Error('Cleanup delegation was not stored');
}
