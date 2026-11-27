import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  type AttemptEvent,
  type AttemptMetadata,
  PROVISIONING_ATTEMPT_EVENT,
  PROVISIONING_CLEANUP_EVENT,
} from './provisioning-attempt-reconciliation.helper';

export function json(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

/** Hands an attempt with a created auth identity to the cleanup saga. */
export async function delegateAttemptCleanup(
  prisma: PrismaService,
  event: AttemptEvent,
  metadata: AttemptMetadata,
  authUserId: string,
): Promise<void> {
  const changed = await prisma.security_audit_events.updateMany({
    where: {
      id: event.id,
      tenant_id: event.tenant_id,
      event_type: PROVISIONING_ATTEMPT_EVENT,
      resolved: false,
    },
    data: {
      event_type: PROVISIONING_CLEANUP_EVENT,
      severity: 'high',
      description:
        'Provisioned account cleanup requires completion or reconciliation',
      metadata: json({
        ...metadata,
        auth_user_id: authUserId,
        resources: metadata.expected_resources,
        stage: 'cleanup_pending',
        updated_at: new Date().toISOString(),
      }),
      updated_at: new Date(),
    },
  });
  if (changed.count !== 1)
    throw new Error('Cleanup delegation was not stored');
}
