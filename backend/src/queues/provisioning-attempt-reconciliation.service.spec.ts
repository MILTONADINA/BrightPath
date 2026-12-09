import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import { PROVISIONING_ATTEMPT_EVENT } from './provisioning-attempt-reconciliation.helper';
import { ProvisioningAttemptReconciliationService } from './provisioning-attempt-reconciliation.service';

describe('ProvisioningAttemptReconciliationService', () => {
  const findMany = jest.fn();
  const count = jest.fn();
  const updateMany = jest.fn();
  const listUsers = jest.fn();
  const getUserById = jest.fn();
  const generateLink = jest.fn();
  const invoke = jest.fn();
  const authClient = {
    auth: { admin: { listUsers, getUserById, generateLink } },
    functions: { invoke },
  };
  const prisma = {
    security_audit_events: { findMany, count, updateMany },
    profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    public_users: { findUnique: jest.fn().mockResolvedValue(null) },
  };
  const supabase = { getClient: jest.fn(() => authClient) };
  const config = {
    get: jest.fn((key: string) =>
      key === 'SUPABASE_SERVICE_ROLE_KEY' ? 'service-key' : undefined,
    ),
  };
  // Feature 79 FR-008: the portal reset target is admitted by the allowlist.
  const redirects = {
    assertRedirectAllowed: jest.fn(async (target: string) => target),
  };
  let service: ProvisioningAttemptReconciliationService;

  function event(stage: string, overrides: Record<string, unknown> = {}) {
    return {
      id: `attempt-${stage}`,
      tenant_id: '2f0f422a-4ebc-49d3-8f12-c6ed5319df5b',
      metadata: {
        schema_version: 1,
        normalized_email: 'new.user@example.test',
        role: 'student',
        frontend_url: 'https://portal.example.test',
        expected_resources: ['student', 'profile', 'role'],
        effect_fingerprint: 'effect-a',
        owner_token: 'owner-a',
        stage,
        auth_user_id: null,
        attempt_started_at: new Date(0).toISOString(),
        auth_created_at: new Date(0).toISOString(),
        auth_creation_attempt_id: `attempt-${stage}`,
        auth_creation_user_id: overrides.auth_user_id ?? null,
        auth_creation_operation: 'admin.createUser',
        updated_at: new Date(0).toISOString(),
        ...overrides,
      } as Prisma.JsonObject,
    };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    count.mockResolvedValue(0);
    updateMany.mockResolvedValue({ count: 1 });
    listUsers.mockResolvedValue({
      data: { users: [], nextPage: null },
      error: null,
    });
    getUserById.mockResolvedValue({ data: { user: null }, error: null });
    generateLink.mockResolvedValue({
      data: { properties: { action_link: 'https://setup.test/link' } },
      error: null,
    });
    invoke.mockResolvedValue({ data: { success: true }, error: null });
    service = new ProvisioningAttemptReconciliationService(
      prisma as unknown as PrismaService,
      supabase as unknown as SupabaseService,
      config as unknown as ConfigService,
      redirects as unknown as RedirectAllowlistService,
    );
  });

  it('bounds the stale global scan and closes a pre-effect reservation', async () => {
    const reserved = event('reserved');
    findMany.mockResolvedValue([reserved]);
    const now = new Date('2026-08-24T12:00:00.000Z');

    await expect(service.reconcilePending(10_000, now)).resolves.toEqual({
      reconciled: 1,
      failed: 0,
      remaining: 0,
    });

    expect(findMany).toHaveBeenCalledWith({
      where: {
        event_type: PROVISIONING_ATTEMPT_EVENT,
        resolved: false,
        updated_at: { lte: new Date('2026-08-24T11:50:00.000Z') },
      },
      select: { id: true, tenant_id: true, metadata: true },
      orderBy: [{ updated_at: 'asc' }, { id: 'asc' }],
      take: 100,
    });
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: reserved.id,
          tenant_id: reserved.tenant_id,
          event_type: PROVISIONING_ATTEMPT_EVENT,
          resolved: false,
        }),
        data: expect.objectContaining({ resolved: true }),
      }),
    );
    expect(listUsers).not.toHaveBeenCalled();
  });

  it('does not manufacture a creation receipt from a matching Auth marker', async () => {
    const pending = event('auth_dispatching');
    findMany.mockResolvedValue([pending]);
    listUsers.mockResolvedValue({
      data: {
        users: [
          {
            id: 'auth-owned',
            created_at: new Date(0).toISOString(),
            email: 'NEW.USER@example.test',
            user_metadata: { provisioning_attempt_id: pending.id },
          },
        ],
        nextPage: null,
      },
      error: null,
    });

    await expect(service.reconcilePending()).resolves.toEqual({
      reconciled: 0,
      failed: 1,
      remaining: 0,
    });

    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          metadata: expect.objectContaining({
            auth_user_id: null,
            expected_resources: ['student', 'profile', 'role'],
            stage: 'auth_indeterminate',
          }),
        }),
      }),
    );
  });

  it('does not adopt a pre-existing account at the same normalized email', async () => {
    const pending = event('auth_dispatching');
    findMany.mockResolvedValue([pending]);
    listUsers.mockResolvedValue({
      data: {
        users: [
          {
            id: 'auth-other',
            email: 'new.user@example.test',
            user_metadata: {},
          },
        ],
        nextPage: null,
      },
      error: null,
    });

    await service.reconcilePending();

    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          metadata: expect.objectContaining({ stage: 'auth_indeterminate' }),
        }),
      }),
    );
    expect(updateMany).not.toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          event_type: 'provisioning_cleanup_required',
        }),
      }),
    );
  });

  it('replays an ambiguous setup dispatch with the account-stable key', async () => {
    const setup = event('setup_in_doubt', { auth_user_id: 'auth-setup' });
    findMany.mockResolvedValue([setup]);
    getUserById.mockResolvedValue({
      data: {
        user: {
          id: 'auth-setup',
          email: 'new.user@example.test',
          user_metadata: { provisioning_attempt_id: setup.id },
        },
      },
      error: null,
    });

    await expect(service.reconcilePending()).resolves.toEqual({
      reconciled: 1,
      failed: 0,
      remaining: 0,
    });

    expect(generateLink).toHaveBeenCalledWith({
      type: 'recovery',
      email: 'new.user@example.test',
      options: {
        redirectTo: 'https://portal.example.test/reset-password',
      },
    });
    expect(invoke).toHaveBeenCalledWith('send-invitation-email', {
      body: {
        tenant_id: setup.tenant_id,
        email: 'new.user@example.test',
        invitation_url: 'https://setup.test/link',
        role: 'student',
      },
      headers: {
        Authorization: 'Bearer service-key',
        'x-idempotency-key': 'account-setup:auth-setup',
      },
    });
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          resolved: true,
          metadata: expect.objectContaining({ stage: 'completed' }),
        }),
      }),
    );
  });

  it('keeps an unacknowledged delivery unresolved and continues the batch', async () => {
    const setup = event('setup_pending', { auth_user_id: 'auth-setup' });
    const reserved = event('reserved');
    findMany.mockResolvedValue([setup, reserved]);
    count.mockResolvedValue(1);
    getUserById.mockResolvedValue({
      data: {
        user: {
          id: 'auth-setup',
          email: 'new.user@example.test',
          user_metadata: { provisioning_attempt_id: setup.id },
        },
      },
      error: null,
    });
    invoke.mockResolvedValue({ data: { success: false }, error: null });

    await expect(service.reconcilePending()).resolves.toEqual({
      reconciled: 1,
      failed: 1,
      remaining: 1,
    });
    expect(updateMany).toHaveBeenCalledTimes(1);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: reserved.id }),
      }),
    );
  });

  it('isolates malformed or incomplete attempts while closing terminal rows', async () => {
    const createdWithoutIdentity = event('auth_created');
    const completed = event('completed', { auth_user_id: 'auth-complete' });
    findMany.mockResolvedValue([createdWithoutIdentity, completed]);

    await expect(service.reconcilePending(0)).resolves.toEqual({
      reconciled: 1,
      failed: 1,
      remaining: 0,
    });
    expect(findMany.mock.calls[0][0].take).toBe(1);
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: completed.id }),
        data: expect.objectContaining({
          resolved: true,
          metadata: expect.objectContaining({ stage: 'completed' }),
        }),
      }),
    );
  });

  it('keeps setup unresolved when Auth is unavailable or does not match', async () => {
    const setup = event('setup_pending', { auth_user_id: 'auth-setup' });
    findMany.mockResolvedValue([setup]);
    getUserById.mockResolvedValueOnce({
      data: { user: null },
      error: new Error('Auth unavailable'),
    });

    await expect(service.reconcilePending()).resolves.toEqual({
      reconciled: 0,
      failed: 1,
      remaining: 0,
    });
    expect(generateLink).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();

    getUserById.mockResolvedValueOnce({
      data: {
        user: {
          id: 'auth-setup',
          email: 'other@example.test',
          user_metadata: { provisioning_attempt_id: setup.id },
        },
      },
      error: null,
    });
    await service.reconcilePending();
    expect(generateLink).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('reports lost cleanup delegation and final resolution writes', async () => {
    const cleanup = event('cleanup_pending', { auth_user_id: 'auth-cleanup' });
    findMany.mockResolvedValueOnce([cleanup]);
    updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.reconcilePending()).resolves.toEqual({
      reconciled: 0,
      failed: 1,
      remaining: 0,
    });

    const failed = event('failed');
    findMany.mockResolvedValueOnce([failed]);
    updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(service.reconcilePending()).resolves.toEqual({
      reconciled: 0,
      failed: 1,
      remaining: 0,
    });
  });

  it('delegates a known Auth identity to the non-loginable cleanup worker', async () => {
    const created = event('auth_created', { auth_user_id: 'auth-created' });
    findMany.mockResolvedValue([created]);

    await expect(service.reconcilePending()).resolves.toEqual({
      reconciled: 1,
      failed: 0,
      remaining: 0,
    });
    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: created.id }),
        data: expect.objectContaining({
          event_type: 'provisioning_cleanup_required',
          metadata: expect.objectContaining({
            auth_user_id: 'auth-created',
            stage: 'cleanup_pending',
          }),
        }),
      }),
    );
  });
});
