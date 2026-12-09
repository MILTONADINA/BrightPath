import type { Prisma } from '@prisma/client';
import type { User } from '@supabase/supabase-js';

export const OWNERSHIP_UNPROVEN =
  'Provisioning ownership unproven; manual review required';

type OwnershipMetadata = Record<string, Prisma.JsonValue | undefined>;

function freshTimestamp(start: unknown, created: unknown): boolean {
  if (typeof start !== 'string' || typeof created !== 'string') return false;
  const startedAt = Date.parse(start);
  const createdAt = Date.parse(created);
  return (
    Number.isFinite(startedAt) &&
    Number.isFinite(createdAt) &&
    createdAt >= startedAt
  );
}

/** Only the current createUser response may mint this receipt; never a lookup/invite. */
export function proveCreatedIdentity(
  metadata: OwnershipMetadata,
  attemptId: string,
  user: User,
): OwnershipMetadata {
  if (
    !freshTimestamp(metadata.attempt_started_at, user.created_at) ||
    user.user_metadata?.provisioning_attempt_id !== attemptId ||
    (user.email ?? '').trim().toLowerCase() !== metadata.normalized_email
  ) {
    throw new Error(OWNERSHIP_UNPROVEN);
  }
  return {
    auth_user_id: user.id,
    auth_created_at: user.created_at,
    auth_creation_attempt_id: attemptId,
    auth_creation_user_id: user.id,
    auth_creation_operation: 'admin.createUser',
  };
}

/** Legacy auth_created / cleanup receipts without proof remain unresolved. */
export function assertDurableCreationProof(
  metadata: OwnershipMetadata,
  attemptId: string,
  userId: string,
): void {
  if (
    metadata.auth_user_id !== userId ||
    metadata.auth_creation_user_id !== userId ||
    metadata.auth_creation_attempt_id !== attemptId ||
    metadata.auth_creation_operation !== 'admin.createUser' ||
    !freshTimestamp(metadata.attempt_started_at, metadata.auth_created_at)
  ) {
    throw new Error(OWNERSHIP_UNPROVEN);
  }
}
