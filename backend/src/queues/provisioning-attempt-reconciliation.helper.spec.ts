import type { Prisma } from '@prisma/client';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  type AttemptMetadata,
  deliverPendingAccountSetup,
  parseAttemptMetadata,
  resolveAttemptAuthIdentity,
} from './provisioning-attempt-reconciliation.helper';

describe('provisioning attempt reconciliation helpers', () => {
  // Feature 79 FR-008: tests that do not exercise refusal admit the target.
  const admit = jest.fn(async (target: string) => target);
  const metadata: AttemptMetadata = {
    schema_version: 1,
    normalized_email: 'new.user@example.test',
    role: 'student',
    frontend_url: 'https://portal.example.test/',
    expected_resources: ['profile', 'student'],
    effect_fingerprint: 'effect-a',
    owner_token: 'owner-a',
    stage: 'setup_pending',
    auth_user_id: 'auth-a',
    updated_at: new Date(0).toISOString(),
  };
  const listUsers = jest.fn();
  const generateLink = jest.fn();
  const invoke = jest.fn();
  const client = {
    auth: { admin: { listUsers, generateLink } },
    functions: { invoke },
  } as unknown as SupabaseClient;

  beforeEach(() => {
    jest.clearAllMocks();
    listUsers.mockResolvedValue({
      data: { users: [], nextPage: null },
      error: null,
    });
    generateLink.mockResolvedValue({
      data: { properties: { action_link: 'https://setup.test/link' } },
      error: null,
    });
    invoke.mockResolvedValue({ data: { success: true }, error: null });
  });

  it('validates durable metadata before acting', () => {
    expect(
      parseAttemptMetadata(metadata as unknown as Prisma.JsonObject),
    ).toEqual(metadata);
    expect(() => parseAttemptMetadata(null)).toThrow('metadata is missing');
    expect(() =>
      parseAttemptMetadata({ ...metadata, stage: 'unknown' }),
    ).toThrow('metadata is invalid');
    expect(() =>
      parseAttemptMetadata({ ...metadata, expected_resources: [1] }),
    ).toThrow('metadata is invalid');
  });

  it('matches Auth only by normalized email plus the exact attempt marker', async () => {
    listUsers
      .mockResolvedValueOnce({
        data: {
          users: Array.from({ length: 200 }, (_, index) => ({
            id: `unrelated-${index}`,
            email: `unrelated-${index}@example.test`,
          })),
          nextPage: 2,
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          users: [
            {
              id: 'auth-a',
              email: ' NEW.USER@EXAMPLE.TEST ',
              user_metadata: { provisioning_attempt_id: 'attempt-a' },
            },
          ],
          nextPage: null,
        },
        error: null,
      });

    await expect(
      resolveAttemptAuthIdentity(client, metadata, 'attempt-a'),
    ).resolves.toEqual({
      status: 'own',
      user: expect.objectContaining({ id: 'auth-a' }),
    });
    expect(listUsers).toHaveBeenNthCalledWith(2, { page: 2, perPage: 200 });

    listUsers.mockResolvedValueOnce({
      data: {
        users: [{ id: 'auth-other', email: metadata.normalized_email }],
        nextPage: null,
      },
      error: null,
    });
    await expect(
      resolveAttemptAuthIdentity(client, metadata, 'attempt-a'),
    ).resolves.toEqual({ status: 'conflict' });
  });

  it('treats only an exhausted directory scan as absence', async () => {
    await expect(
      resolveAttemptAuthIdentity(client, metadata, 'attempt-a'),
    ).resolves.toEqual({ status: 'absent' });

    listUsers.mockClear();
    listUsers.mockResolvedValue({
      data: {
        users: Array.from({ length: 200 }, (_, index) => ({
          id: `auth-${index}`,
          email: `other-${index}@example.test`,
        })),
        nextPage: 2,
      },
      error: null,
    });
    await expect(
      resolveAttemptAuthIdentity(client, metadata, 'attempt-a'),
    ).rejects.toThrow('exceeded its safe bound');
    expect(listUsers).toHaveBeenCalledTimes(100);

    listUsers.mockResolvedValueOnce({
      data: null,
      error: new Error('directory unavailable'),
    });
    await expect(
      resolveAttemptAuthIdentity(client, metadata, 'attempt-a'),
    ).rejects.toThrow('directory unavailable');
  });

  it('replays setup with an account-stable delivery identity', async () => {
    await deliverPendingAccountSetup(
      client,
      metadata,
      'tenant-a',
      'service-key',
      admit,
    );

    expect(generateLink).toHaveBeenCalledWith({
      type: 'recovery',
      email: metadata.normalized_email,
      options: {
        redirectTo: 'https://portal.example.test/reset-password',
      },
    });
    expect(invoke).toHaveBeenCalledWith('send-invitation-email', {
      body: {
        tenant_id: 'tenant-a',
        email: metadata.normalized_email,
        invitation_url: 'https://setup.test/link',
        role: metadata.role,
      },
      headers: {
        Authorization: 'Bearer service-key',
        'x-idempotency-key': 'account-setup:auth-a',
      },
    });
  });

  it('refuses setup without durable identity, safe redirect, or acknowledgement', async () => {
    await expect(
      deliverPendingAccountSetup(
        client,
        { ...metadata, auth_user_id: null },
        'tenant-a',
        'service-key',
        admit,
      ),
    ).rejects.toThrow('not configured');
    await expect(
      deliverPendingAccountSetup(client, metadata, 'tenant-a', '', admit),
    ).rejects.toThrow('not configured');
    await expect(
      deliverPendingAccountSetup(
        client,
        { ...metadata, frontend_url: 'ftp://portal.example.test' },
        'tenant-a',
        'service-key',
        admit,
      ),
    ).rejects.toThrow('redirect is invalid');

    generateLink.mockResolvedValueOnce({ data: {}, error: null });
    await expect(
      deliverPendingAccountSetup(
        client,
        metadata,
        'tenant-a',
        'service-key',
        admit,
      ),
    ).rejects.toThrow('Missing link');

    generateLink.mockResolvedValueOnce({
      data: { properties: { action_link: 'https://setup.test/link' } },
      error: null,
    });
    invoke.mockResolvedValueOnce({
      data: { success: true, simulation: true },
      error: null,
    });
    await expect(
      deliverPendingAccountSetup(
        client,
        metadata,
        'tenant-a',
        'service-key',
        admit,
      ),
    ).rejects.toThrow('not acknowledged');
  });
});
