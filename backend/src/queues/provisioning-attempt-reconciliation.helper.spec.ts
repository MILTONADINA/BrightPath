import type { Prisma } from '@prisma/client';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  type AttemptMetadata,
  deliverPendingAccountSetup,
  logReconciliationFailure,
  parseAttemptMetadata,
  resolveAttemptAuthIdentity,
  SetupDeliveryUnavailableError,
} from './provisioning-attempt-reconciliation.helper';

describe('provisioning attempt reconciliation helpers', () => {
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

  describe('setup re-dispatch through the transactional-mail operation', () => {
    const setup = {
      deliverable: true,
      issueAndSend: jest.fn(),
    };
    beforeEach(() => {
      setup.deliverable = true;
      setup.issueAndSend.mockResolvedValue('SENT');
    });

    it('issues one fresh link for the durable identity and demands provider acceptance', async () => {
      await deliverPendingAccountSetup(setup, metadata, 'New User');

      // No provider recovery link and no Edge relay: the one operation only.
      expect(setup.issueAndSend).toHaveBeenCalledTimes(1);
      expect(setup.issueAndSend).toHaveBeenCalledWith({
        userId: 'auth-a',
        email: metadata.normalized_email,
        role: metadata.role,
        recipientName: 'New User',
      });
      expect(generateLink).not.toHaveBeenCalled();
      expect(invoke).not.toHaveBeenCalled();
    });

    it.each(['IN_DOUBT', 'UNDELIVERABLE'])(
      'does not claim delivery when the operation answers %s',
      async (outcome) => {
        setup.issueAndSend.mockResolvedValue(outcome);
        await expect(
          deliverPendingAccountSetup(setup, metadata, null),
        ).rejects.toThrow('not acknowledged');
      },
    );

    it('issues nothing without a durable identity or while links cannot be delivered', async () => {
      await expect(
        deliverPendingAccountSetup(
          setup,
          { ...metadata, auth_user_id: null },
          null,
        ),
      ).rejects.toBeInstanceOf(SetupDeliveryUnavailableError);
      setup.deliverable = false;
      await expect(
        deliverPendingAccountSetup(setup, metadata, null),
      ).rejects.toThrow('not configured');
      expect(setup.issueAndSend).not.toHaveBeenCalled();
    });

    it('warns for a standing condition and errors for an incident', () => {
      const logger = { warn: jest.fn(), error: jest.fn() };
      logReconciliationFailure(
        logger,
        'attempt-a',
        new SetupDeliveryUnavailableError(),
      );
      logReconciliationFailure(logger, 'attempt-b', new Error('boom'));
      logReconciliationFailure(logger, 'attempt-c', 'plain');
      expect(logger.warn).toHaveBeenCalledWith(
        'Provisioning attempt attempt-a waits: Provisioning setup delivery is not configured',
      );
      expect(logger.error).toHaveBeenCalledWith(
        'Provisioning attempt attempt-b failed: boom',
      );
      expect(logger.error).toHaveBeenCalledWith(
        'Provisioning attempt attempt-c failed: plain',
      );
    });
  });
});
