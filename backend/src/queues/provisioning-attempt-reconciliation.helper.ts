import type { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { AccountSetupService } from '../auth/account-setup.service';

export const PROVISIONING_ATTEMPT_EVENT = 'account_provisioning_attempt';
export const PROVISIONING_CLEANUP_EVENT = 'provisioning_cleanup_required';

export type ProvisioningAttemptStage =
  | 'reserved'
  | 'auth_dispatching'
  | 'auth_created'
  | 'setup_pending'
  | 'setup_in_doubt'
  | 'cleanup_pending'
  | 'completed'
  | 'failed';

export interface AttemptMetadata {
  schema_version: 1;
  normalized_email: string;
  role: string;
  frontend_url: string;
  expected_resources: string[];
  effect_fingerprint: string;
  owner_token: string;
  stage: ProvisioningAttemptStage;
  auth_user_id: string | null;
  updated_at: string;
  [key: string]: Prisma.JsonValue | undefined;
}

export interface AttemptEvent {
  id: string;
  tenant_id: string;
  metadata: Prisma.JsonValue | null;
}

const STAGES = new Set<ProvisioningAttemptStage>([
  'reserved',
  'auth_dispatching',
  'auth_created',
  'setup_pending',
  'setup_in_doubt',
  'cleanup_pending',
  'completed',
  'failed',
]);

export function parseAttemptMetadata(
  value: Prisma.JsonValue | null,
): AttemptMetadata {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Provisioning attempt metadata is missing');
  }
  const item = value as Record<string, Prisma.JsonValue | undefined>;
  if (
    item.schema_version !== 1 ||
    typeof item.normalized_email !== 'string' ||
    typeof item.role !== 'string' ||
    typeof item.frontend_url !== 'string' ||
    !Array.isArray(item.expected_resources) ||
    !item.expected_resources.every((entry) => typeof entry === 'string') ||
    typeof item.effect_fingerprint !== 'string' ||
    typeof item.owner_token !== 'string' ||
    typeof item.stage !== 'string' ||
    !STAGES.has(item.stage as ProvisioningAttemptStage) ||
    (item.auth_user_id !== null && typeof item.auth_user_id !== 'string')
  ) {
    throw new Error('Provisioning attempt metadata is invalid');
  }
  return item as unknown as AttemptMetadata;
}

export type AuthIdentityResolution =
  { status: 'own'; user: User } | { status: 'conflict' } | { status: 'absent' };

/** Exhaust the supported Auth Admin pager; a capped scan is never absence. */
export async function resolveAttemptAuthIdentity(
  client: SupabaseClient,
  metadata: AttemptMetadata,
  attemptId: string,
): Promise<AuthIdentityResolution> {
  const perPage = 200;
  for (let page = 1; page <= 100; page++) {
    const { data, error } = await client.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) throw error;
    const users = data?.users ?? [];
    const match = users.find(
      (user) =>
        (user.email ?? '').trim().toLowerCase() === metadata.normalized_email,
    );
    if (match) {
      return match.user_metadata?.provisioning_attempt_id === attemptId
        ? { status: 'own', user: match }
        : { status: 'conflict' };
    }
    if (data?.nextPage === null || users.length < perPage) {
      return { status: 'absent' };
    }
  }
  throw new Error('Auth directory reconciliation exceeded its safe bound');
}

/** Setup links cannot be delivered by this deployment (ceremonies or mail disabled). */
export class SetupDeliveryUnavailableError extends Error {
  constructor() {
    super('Provisioning setup delivery is not configured');
    this.name = 'SetupDeliveryUnavailableError';
  }
}

/**
 * Re-dispatch the durable setup outbox through the ONE transactional-mail
 * operation (INV-SEC-031). Each dispatch issues a fresh single-use setup link
 * that supersedes the earlier one, so a retry after a lost response can never
 * leave two working links. While no link can be delivered it issues nothing.
 */
export async function deliverPendingAccountSetup(
  setup: Pick<AccountSetupService, 'deliverable' | 'issueAndSend'>,
  metadata: AttemptMetadata,
  recipientName: string | null,
): Promise<void> {
  if (!metadata.auth_user_id || !setup.deliverable)
    throw new SetupDeliveryUnavailableError();
  const result = await setup.issueAndSend({
    userId: metadata.auth_user_id,
    email: metadata.normalized_email,
    role: metadata.role,
    recipientName,
  });
  if (result !== 'SENT') throw new Error('Setup delivery was not acknowledged');
}

/**
 * A deployment that cannot deliver setup links is a standing, known condition
 * (warn, never alert); every other failure is an incident (error).
 */
export function logReconciliationFailure(
  logger: Pick<Logger, 'warn' | 'error'>,
  eventId: string,
  error: unknown,
): void {
  const message = error instanceof Error ? error.message : String(error);
  if (error instanceof SetupDeliveryUnavailableError)
    logger.warn(`Provisioning attempt ${eventId} waits: ${message}`);
  else logger.error(`Provisioning attempt ${eventId} failed: ${message}`);
}
