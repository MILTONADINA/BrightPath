import { createHash, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import type { AuthError, SupabaseClient, User } from '@supabase/supabase-js';
import {
  assertProvisioningCleanupClaim,
  claimProvisioningCleanup,
} from './provisioning-custody-fence.helper';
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
    identity_custody: 'unknown',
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

type IdentitySagaPrisma = SagaPrisma &
  Pick<PrismaClient | Prisma.TransactionClient, 'profiles' | 'public_users'>;

/** Shared deny-only check, also required immediately before worker cleanup. */
export async function provisioningIdentityIsUnattached(
  prisma: Pick<IdentitySagaPrisma, 'profiles' | 'public_users'>,
  userId: string,
): Promise<boolean> {
  const [profile, publicUser] = await Promise.all([
    prisma.profiles.findUnique({
      where: { id: userId },
      select: { id: true },
    }),
    prisma.public_users.findUnique({
      where: { id: userId },
      select: { id: true },
    }),
  ]);
  return !profile && !publicUser;
}

/** A late unique collision never grants custody for Auth compensation. */
export async function rejectBackendProvisioningIdentity(
  prisma: SagaPrisma,
  saga: BackendProvisioningSaga,
): Promise<void> {
  await transition(
    prisma,
    saga,
    'failed',
    { identity_custody: 'conflict' },
    true,
  );
}

/** An invite response is not proof that an existing account belongs to us. */
export async function quarantineImportedProvisioningIdentity(
  prisma: SagaPrisma,
  saga: BackendProvisioningSaga,
  userId: string,
): Promise<never> {
  // Keep the operator work durable and unresolved. A correlation marker is not
  // a receipt authorizing adoption or provider cleanup of an occupied identity.
  await transition(prisma, saga, 'auth_created', {
    auth_user_id: userId,
    identity_custody: 'conflict',
  });
  throw new BackendProvisioningPending(saga.id, 'auth_created');
}

/** An invite response is not proof that an existing account belongs to us. */
async function assertUnattachedIdentity(
  prisma: IdentitySagaPrisma,
  saga: BackendProvisioningSaga,
  userId: string,
): Promise<void> {
  let occupied: boolean;
  try {
    // Identity-global deny-only collision check; include inactive rows.
    occupied = !(await provisioningIdentityIsUnattached(prisma, userId));
  } catch {
    // A failed lookup cannot authorize ownership or destructive compensation.
    throw new BackendProvisioningPending(saga.id, 'auth_dispatching');
  }
  if (occupied) {
    if (saga.metadata.source === 'backend-staff-import')
      await quarantineImportedProvisioningIdentity(prisma, saga, userId);
    await rejectBackendProvisioningIdentity(prisma, saga);
    throw new ConflictException('Account provisioning is not permitted');
  }
}

/** Invite with the saga marker, reconciling response loss by email + marker. */
export async function inviteProvisionedIdentity(
  prisma: IdentitySagaPrisma,
  supabase: SupabaseClient,
  saga: BackendProvisioningSaga,
  data: Record<string, unknown>,
  providerFailure: (error: AuthError | null) => BadRequestException = () =>
    new BadRequestException('Failed to create auth user'),
): Promise<ProvisionedAuthIdentity> {
  await transition(prisma, saga, 'auth_dispatching');
  let result: Awaited<
    ReturnType<typeof supabase.auth.admin.inviteUserByEmail>
  > | null = null;
  let threw = false;
  try {
    result = await supabase.auth.admin.inviteUserByEmail(
      saga.metadata.normalized_email,
      { data: { ...data, provisioning_attempt_id: saga.id } },
    );
  } catch {
    threw = true;
  }
  const returned = result?.data?.user ?? null;
  if (returned && result?.error === null) {
    await assertUnattachedIdentity(prisma, saga, returned.id);
    // A successful invite result belongs to the exact request above even when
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
      identity_custody: 'verified',
    });
    return { status: 'ready', user: ownedUser, delivery: 'confirmed' };
  }
  // Imported-staff rollback requires an acknowledged, persisted create receipt.
  // A correlation marker alone must leave that path indeterminate for an operator.
  const canReconcile =
    saga.metadata.source !== 'backend-staff-import' &&
    typeof supabase.auth.admin.listUsers === 'function';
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
    await assertUnattachedIdentity(prisma, saga, reconciled.user.id);
    await transition(prisma, saga, 'auth_created', {
      auth_user_id: reconciled.user.id,
      identity_custody: 'verified',
    });
    return {
      status: 'ready',
      user: reconciled.user,
      delivery: 'in_doubt',
    };
  }
  if (!threw) {
    await transition(prisma, saga, 'failed', {}, true);
    throw providerFailure(result?.error ?? null);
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
  prisma: IdentitySagaPrisma,
  saga: BackendProvisioningSaga,
  rollback: () => Promise<void>,
): Promise<void> {
  if (saga.metadata.auth_user_id) {
    let unattached = false;
    try {
      unattached = await provisioningIdentityIsUnattached(
        prisma,
        saga.metadata.auth_user_id,
      );
    } catch {
      // Unknown custody cannot authorize even foreground compensation.
    }
    if (!unattached || saga.metadata.identity_custody !== 'verified') {
      throw new BackendProvisioningPending(saga.id, saga.metadata.stage);
    }
  }
  await transition(prisma, saga, 'cleanup_pending');
  try {
    if (saga.metadata.auth_user_id) {
      const claim = await claimProvisioningCleanup(
        prisma,
        saga.id,
        saga.tenantId,
        saga.metadata.auth_user_id,
        saga.metadata,
      );
      await assertProvisioningCleanupClaim(prisma, claim);
    }
    await rollback();
  } catch {
    throw new BackendProvisioningPending(saga.id, 'cleanup_pending');
  }
  await transition(prisma, saga, 'failed', {}, true);
}
