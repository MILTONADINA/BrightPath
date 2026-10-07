import { createHash, randomUUID } from 'node:crypto';
import { BadRequestException, HttpException, HttpStatus } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import type { AccountSetupService } from '../auth/account-setup.service';
import {
  type AttemptMetadata,
  parseAttemptMetadata,
  PROVISIONING_ATTEMPT_EVENT,
  resolveAttemptAuthIdentity,
} from '../queues/provisioning-attempt-reconciliation.helper';

export type SagaPrisma = Pick<
  PrismaClient | Prisma.TransactionClient,
  'security_audit_events'
>;

export interface BackendProvisioningPlan {
  tenantId: string;
  operationId: string;
  email: string;
  role: string;
  organizationId: string | null;
  source: string;
  frontendUrl: string;
  expectedResources: string[];
  effect: unknown;
}

export interface BackendProvisioningSaga {
  id: string;
  tenantId: string;
  metadata: AttemptMetadata;
}

export type BeginBackendProvisioning =
  | { status: 'owned'; saga: BackendProvisioningSaga }
  | { status: 'completed'; accountId: string; reconciliationId: string };

export class BackendProvisioningPending extends HttpException {
  constructor(
    readonly reconciliationId: string,
    readonly stage: AttemptMetadata['stage'],
  ) {
    super(
      {
        statusCode: HttpStatus.ACCEPTED,
        code: 'PROVISIONING_RECONCILIATION_REQUIRED',
        error: 'Account provisioning requires reconciliation',
        reconciliation_id: reconciliationId,
        stage,
      },
      HttpStatus.ACCEPTED,
    );
    this.name = 'BackendProvisioningPending';
  }
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, canonical(item)]),
    );
  }
  return value === undefined ? null : value;
}

function digest(value: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(canonical(value)))
    .digest('hex');
}

function deterministicUuid(value: unknown): string {
  const bytes = Buffer.from(digest(value).slice(0, 32), 'hex');
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function asJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

/** Insert the account-level marker before any Auth invitation is dispatched. */
export async function beginBackendProvisioningSaga(
  prisma: SagaPrisma,
  plan: BackendProvisioningPlan,
  ownerToken = randomUUID(),
  now = new Date(),
): Promise<BeginBackendProvisioning> {
  if (!plan.operationId.trim()) {
    throw new BadRequestException(
      'Idempotency-Key is required for account provisioning',
    );
  }
  const id = deterministicUuid({
    namespace: 'account-provisioning',
    tenantId: plan.tenantId,
    operationId: plan.operationId,
  });
  const fingerprint = digest({
    email: plan.email.trim().toLowerCase(),
    role: plan.role,
    organizationId: plan.organizationId,
    source: plan.source,
    expectedResources: [...plan.expectedResources].sort(),
    effect: plan.effect,
  });
  const metadata: AttemptMetadata = {
    schema_version: 1,
    normalized_email: plan.email.trim().toLowerCase(),
    role: plan.role,
    organization_id: plan.organizationId,
    source: plan.source,
    frontend_url: plan.frontendUrl,
    expected_resources: [...plan.expectedResources].sort(),
    effect_fingerprint: fingerprint,
    owner_token: ownerToken,
    stage: 'reserved',
    auth_user_id: null,
    updated_at: now.toISOString(),
  };
  try {
    await prisma.security_audit_events.create({
      data: {
        id,
        tenant_id: plan.tenantId,
        event_type: PROVISIONING_ATTEMPT_EVENT,
        severity: 'medium',
        description:
          'Account provisioning requires completion or reconciliation',
        metadata: asJson(metadata),
        resolved: false,
        created_at: now,
        updated_at: now,
      },
    });
    return { status: 'owned', saga: { id, tenantId: plan.tenantId, metadata } };
  } catch {
    // A unique conflict and a lost INSERT acknowledgement share the same safe
    // recovery path: read the deterministic row before deciding anything.
  }
  let existing: {
    metadata: Prisma.JsonValue | null;
    resolved: boolean | null;
  } | null;
  try {
    existing = await prisma.security_audit_events.findFirst({
      where: {
        id,
        tenant_id: plan.tenantId,
      },
      select: { metadata: true, resolved: true },
    });
  } catch {
    throw new BackendProvisioningPending(id, 'reserved');
  }
  if (!existing) throw new BackendProvisioningPending(id, 'reserved');
  let recovered: AttemptMetadata;
  try {
    recovered = parseAttemptMetadata(existing.metadata);
  } catch {
    throw new BackendProvisioningPending(id, 'reserved');
  }
  if (
    recovered.effect_fingerprint !== fingerprint ||
    recovered.normalized_email !== metadata.normalized_email
  ) {
    throw new BadRequestException(
      'Idempotency-Key was already used for different provisioning intent',
    );
  }
  if (existing.resolved) {
    if (recovered.stage === 'completed' && recovered.auth_user_id) {
      return {
        status: 'completed',
        accountId: recovered.auth_user_id,
        reconciliationId: id,
      };
    }
    throw new BadRequestException('Provisioning operation already failed');
  }
  if (recovered.stage === 'reserved') {
    const claimed = {
      ...recovered,
      owner_token: ownerToken,
      updated_at: now.toISOString(),
    };
    const result = await prisma.security_audit_events.updateMany({
      where: {
        id,
        tenant_id: plan.tenantId,
        event_type: PROVISIONING_ATTEMPT_EVENT,
        resolved: false,
        AND: [
          {
            metadata: { path: ['owner_token'], equals: recovered.owner_token },
          },
          { metadata: { path: ['stage'], equals: 'reserved' } },
        ],
      },
      data: { metadata: asJson(claimed), updated_at: now },
    });
    if (result.count === 1) {
      return {
        status: 'owned',
        saga: { id, tenantId: plan.tenantId, metadata: claimed },
      };
    }
  }
  throw new BackendProvisioningPending(id, recovered.stage);
}

async function transition(
  prisma: SagaPrisma,
  saga: BackendProvisioningSaga,
  stage: AttemptMetadata['stage'],
  patch: Partial<AttemptMetadata> = {},
  resolved = false,
): Promise<void> {
  const previous = saga.metadata;
  const now = new Date();
  const next = { ...previous, ...patch, stage, updated_at: now.toISOString() };
  let result: { count: number };
  try {
    result = await prisma.security_audit_events.updateMany({
      where: {
        id: saga.id,
        tenant_id: saga.tenantId,
        event_type: PROVISIONING_ATTEMPT_EVENT,
        resolved: false,
        AND: [
          { metadata: { path: ['owner_token'], equals: previous.owner_token } },
          { metadata: { path: ['stage'], equals: previous.stage } },
        ],
      },
      data: {
        metadata: asJson(next),
        resolved,
        resolved_at: resolved ? now : null,
        updated_at: now,
      },
    });
  } catch {
    throw new BackendProvisioningPending(saga.id, previous.stage);
  }
  if (result.count !== 1) {
    throw new BackendProvisioningPending(saga.id, previous.stage);
  }
  saga.metadata = next;
}

export interface ProvisionedAuthIdentity {
  status: 'ready';
  user: User;
  delivery: 'confirmed' | 'in_doubt';
}

/**
 * Create the provider identity with the saga marker, then deliver its setup
 * link through the ONE transactional-mail operation (INV-SEC-030/031). The
 * provider never mails anyone (no `inviteUserByEmail`): the identity is created
 * unconfirmed, and delivery is confirmed only when the mail provider accepted
 * the link. A response lost between creation and acknowledgement is reconciled
 * by email + marker and left as an in-doubt delivery for the queue to complete.
 */
export async function inviteProvisionedIdentity(
  prisma: SagaPrisma,
  supabase: SupabaseClient,
  saga: BackendProvisioningSaga,
  data: Record<string, unknown>,
  setup: Pick<AccountSetupService, 'issueAndSend'>,
): Promise<ProvisionedAuthIdentity> {
  await transition(prisma, saga, 'auth_dispatching');
  let result: Awaited<
    ReturnType<typeof supabase.auth.admin.createUser>
  > | null = null;
  let threw = false;
  try {
    result = await supabase.auth.admin.createUser({
      email: saga.metadata.normalized_email,
      email_confirm: false,
      user_metadata: { ...data, provisioning_attempt_id: saga.id },
    });
  } catch {
    threw = true;
  }
  const returned = result?.data?.user ?? null;
  if (returned && result?.error === null) {
    // A successful create result belongs to the exact request above even when
    // the SDK response omits echoed metadata. The marker was part of the Auth
    // write; synthesize it locally for the caller and later reconciliation.
    const ownedUser = {
      ...returned,
      email: returned.email ?? saga.metadata.normalized_email,
      user_metadata: {
        ...returned.user_metadata,
        provisioning_attempt_id: saga.id,
      },
    };
    await transition(prisma, saga, 'auth_created', {
      auth_user_id: ownedUser.id,
    });
    const delivered = await setup.issueAndSend({
      userId: ownedUser.id,
      email: saga.metadata.normalized_email,
      role: saga.metadata.role,
      recipientName: typeof data.full_name === 'string' ? data.full_name : null,
    });
    return {
      status: 'ready',
      user: ownedUser,
      delivery: delivered === 'SENT' ? 'confirmed' : 'in_doubt',
    };
  }
  const canReconcile = typeof supabase.auth.admin.listUsers === 'function';
  let reconciled:
    | Awaited<ReturnType<typeof resolveAttemptAuthIdentity>>
    | { status: 'absent' };
  try {
    reconciled = canReconcile
      ? await resolveAttemptAuthIdentity(supabase, saga.metadata, saga.id)
      : { status: 'absent' };
  } catch {
    throw new BackendProvisioningPending(saga.id, 'auth_dispatching');
  }
  if (reconciled.status === 'own') {
    await transition(prisma, saga, 'auth_created', {
      auth_user_id: reconciled.user.id,
    });
    return {
      status: 'ready',
      user: reconciled.user,
      delivery: 'in_doubt',
    };
  }
  if (!threw) {
    await transition(prisma, saga, 'failed', {}, true);
    throw new BadRequestException('Failed to create auth user');
  }
  throw new BackendProvisioningPending(saga.id, 'auth_dispatching');
}

/** Finish only confirmed delivery; ambiguous delivery stays as a durable outbox. */
export async function completeBackendProvisioningSaga(
  prisma: SagaPrisma,
  saga: BackendProvisioningSaga,
  delivery: ProvisionedAuthIdentity['delivery'],
  accountId = saga.metadata.auth_user_id,
): Promise<{ provisioning_status: string; reconciliation_id: string }> {
  const accountPatch = accountId ? { auth_user_id: accountId } : {};
  if (delivery === 'in_doubt') {
    await transition(prisma, saga, 'setup_in_doubt', accountPatch);
    return {
      provisioning_status: 'pending_reconciliation',
      reconciliation_id: saga.id,
    };
  }
  await transition(prisma, saga, 'completed', accountPatch, true);
  return {
    provisioning_status: 'completed',
    reconciliation_id: saga.id,
  };
}

/** Record broad expected cleanup before calling the surface-specific rollback. */
export async function compensateBackendProvisioningSaga(
  prisma: SagaPrisma,
  saga: BackendProvisioningSaga,
  rollback: () => Promise<void>,
): Promise<void> {
  await transition(prisma, saga, 'cleanup_pending');
  try {
    await rollback();
  } catch {
    throw new BackendProvisioningPending(saga.id, 'cleanup_pending');
  }
  await transition(prisma, saga, 'failed', {}, true);
}
