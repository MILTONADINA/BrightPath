import { Prisma } from '@prisma/client';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { edgeInvocationAdmitted } from '../common/edge-function-registry.helper';
import { refuseFirstReleaseEdgeOperation } from '../common/first-release-edge-refusal.helper';

export const PROVISIONING_ATTEMPT_EVENT = 'account_provisioning_attempt';
export const PROVISIONING_CLEANUP_EVENT = 'provisioning_cleanup_required';

export type ProvisioningAttemptStage =
  | 'reserved'
  | 'auth_dispatching'
  | 'auth_indeterminate'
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
  'auth_indeterminate',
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

/**
 * Feature 79 FR-008: a server-built return target is admitted only through the
 * exact redirect allowlist (RedirectAllowlistService.assertRedirectAllowed).
 * Required, never defaulted: a missing admitter cannot fall back to "allow".
 */
export type RedirectAdmitter = (target: string) => Promise<string>;

/** Re-dispatch the durable setup outbox with the account-stable relay key. */
export async function deliverPendingAccountSetup(
  client: SupabaseClient,
  metadata: AttemptMetadata,
  tenantId: string,
  serviceKey: string,
  admitRedirect: RedirectAdmitter,
): Promise<void> {
  refuseFirstReleaseEdgeOperation();
  if (!metadata.auth_user_id || !serviceKey) {
    throw new Error('Provisioning setup delivery is not configured');
  }
  // Feature 73 FR-011: only a RETAINED, backend-callable Edge Function may be
  // invoked. Checked before any recovery link is minted so an unadmitted
  // function fails closed with no side effect; the throw keeps the attempt
  // in its current stage for the next reconciliation (failure retained).
  if (!edgeInvocationAdmitted('send-invitation-email', 'backend')) {
    throw new Error('Edge function send-invitation-email is not admitted');
  }
  const frontend = new URL(metadata.frontend_url);
  if (frontend.protocol !== 'https:' && frontend.protocol !== 'http:') {
    throw new Error('Provisioning setup redirect is invalid');
  }
  // Fails closed with SECURITY.REDIRECT.NOT_ALLOWED (and the payload-free
  // `redirect.refused` signal) before any provider link is minted.
  const redirectTo = await admitRedirect(
    `${frontend.href.replace(/\/+$/, '')}/reset-password`,
  );
  const link = await client.auth.admin.generateLink({
    type: 'recovery',
    email: metadata.normalized_email,
    options: { redirectTo },
  });
  const actionLink = link.data?.properties?.action_link;
  if (link.error || !actionLink) throw link.error ?? new Error('Missing link');

  const delivery = await client.functions.invoke('send-invitation-email', {
    body: {
      tenant_id: tenantId,
      email: metadata.normalized_email,
      invitation_url: actionLink,
      role: metadata.role,
    },
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      'x-idempotency-key': `account-setup:${metadata.auth_user_id}`,
    },
  });
  const acknowledgement = delivery.data as {
    success?: boolean;
    simulation?: boolean;
  } | null;
  if (
    delivery.error ||
    acknowledgement?.success !== true ||
    acknowledgement.simulation === true
  ) {
    throw delivery.error ?? new Error('Setup delivery was not acknowledged');
  }
}
