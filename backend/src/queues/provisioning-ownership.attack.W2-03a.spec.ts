import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import { ProvisioningAttemptReconciliationService } from './provisioning-attempt-reconciliation.service';
import { ProvisioningCleanupService } from './provisioning-cleanup.service';

const start = '2026-12-06T12:00:00.000Z';
const metadata = {
  schema_version: 1,
  normalized_email: 'victim@example.test',
  role: 'teacher',
  frontend_url: 'https://portal.example.test',
  expected_resources: ['staff', 'profile'],
  resources: ['staff', 'profile'],
  effect_fingerprint: 'effect',
  owner_token: 'owner',
  stage: 'cleanup_pending',
  auth_user_id: 'foreign-id',
  attempt_started_at: start,
  auth_created_at: start,
  auth_creation_attempt_id: 'attempt-b',
  auth_creation_user_id: 'foreign-id',
  auth_creation_operation: 'admin.createUser',
  identity_custody: 'verified',
  updated_at: start,
};

async function harness(patch: Prisma.JsonObject = {}, old = false) {
  const event = {
    id: 'attempt-b',
    tenant_id: 'tenant-b',
    metadata: { ...metadata, ...patch },
  };
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const staffDelete = jest.fn().mockResolvedValue({ count: 1 });
  const profileDelete = jest.fn().mockResolvedValue({ count: 1 });
  // The custody claim fence re-reads the held claim before each destructive step.
  const findFirst = jest.fn().mockResolvedValue({ id: event.id });
  const tx = {
    staff: { deleteMany: staffDelete },
    profiles: { deleteMany: profileDelete },
    security_audit_events: { updateMany, findFirst },
  };
  const transaction = jest.fn(
    async (work: (client: typeof tx) => Promise<void>) => work(tx),
  );
  const prisma = {
    profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    public_users: { findUnique: jest.fn().mockResolvedValue(null) },
    security_audit_events: {
      findMany: jest.fn().mockResolvedValue([event]),
      count: jest.fn().mockResolvedValue(1),
      updateMany,
      findFirst,
    },
    $transaction: transaction,
  };
  const user = {
    id: 'foreign-id',
    email: 'victim@example.test',
    created_at: old ? '2025-01-01T00:00:00.000Z' : start,
    user_metadata: { provisioning_attempt_id: event.id },
  };
  const deleteUser = jest.fn().mockResolvedValue({ error: null });
  const updateUserById = jest.fn().mockResolvedValue({ error: null });
  const client = {
    auth: {
      admin: {
        listUsers: jest.fn().mockResolvedValue({
          data: { users: [user], nextPage: null },
          error: null,
        }),
        deleteUser,
        updateUserById,
      },
    },
  };
  const module = await Test.createTestingModule({
    providers: [
      ProvisioningAttemptReconciliationService,
      ProvisioningCleanupService,
      { provide: PrismaService, useValue: prisma },
      { provide: SupabaseService, useValue: { getClient: () => client } },
      { provide: ConfigService, useValue: {} },
      { provide: RedirectAllowlistService, useValue: {} },
    ],
  }).compile();
  return {
    event,
    user,
    updateMany,
    transaction,
    deleteUser,
    updateUserById,
    staffDelete,
    profileDelete,
    module,
    reconcile: module.get(ProvisioningAttemptReconciliationService),
    cleanup: module.get(ProvisioningCleanupService),
  };
}

describe('W2-03a durable provisioning ownership', () => {
  it.each([start, '2026-12-06T12:00:00.001Z'])(
    'R3 worker: response loss cannot manufacture a creation receipt (%s)',
    async (createdAt) => {
      const h = await harness({
        stage: 'auth_dispatching',
        auth_user_id: null,
        auth_created_at: null,
      });
      h.user.created_at = createdAt;
      try {
        expect(await h.reconcile.reconcilePending()).toEqual({
          reconciled: 0,
          failed: 1,
          remaining: 1,
        });
        expect(h.updateMany).not.toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              event_type: 'provisioning_cleanup_required',
            }),
          }),
        );
        expect(h.deleteUser).not.toHaveBeenCalled();
        expect(h.updateUserById).not.toHaveBeenCalled();
      } finally {
        await h.module.close();
      }
    },
  );
  it('W2-03a: a held unmarked identity remains unresolved on the next reconciliation pass', async () => {
    const h = await harness({ stage: 'auth_dispatching', auth_user_id: null });
    h.user.user_metadata.provisioning_attempt_id = 'other-attempt';
    try {
      expect(await h.reconcile.reconcilePending()).toEqual({
        reconciled: 0,
        failed: 1,
        remaining: 1,
      });
      expect(h.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            metadata: expect.objectContaining({ stage: 'auth_indeterminate' }),
          }),
        }),
      );
      expect(h.deleteUser).not.toHaveBeenCalled();
    } finally {
      await h.module.close();
    }
  });
  const invalid = [
    { auth_creation_operation: null },
    { auth_creation_operation: 'inviteUserByEmail' },
    { auth_created_at: null },
    { auth_created_at: '2025-01-01T00:00:00.000Z' },
    { auth_creation_attempt_id: 'other-attempt' },
    { auth_creation_user_id: 'other-identity' },
    { attempt_started_at: null },
    { auth_created_at: 'invalid-date' },
  ];
  afterEach(() => jest.restoreAllMocks());

  it.each(['auth_created', 'cleanup_pending'])(
    'W2-03a: reconciliation holds legacy %s without durable ownership proof',
    async (stage) => {
      const h = await harness({ stage, auth_created_at: null });
      const log = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      try {
        expect(await h.reconcile.reconcilePending()).toEqual({
          reconciled: 0,
          failed: 1,
          remaining: 1,
        });
        expect(h.updateMany).not.toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({
              event_type: 'provisioning_cleanup_required',
            }),
          }),
        );
        expect(h.deleteUser).not.toHaveBeenCalled();
        expect(log).toHaveBeenCalledWith(
          expect.stringContaining('manual review required'),
        );
        expect(JSON.stringify(log.mock.calls)).not.toContain('foreign-id');
        expect(JSON.stringify(log.mock.calls)).not.toContain(
          'victim@example.test',
        );
      } finally {
        await h.module.close();
      }
    },
  );

  it('W2-03a: response-loss reconciliation cannot treat an old account with this marker as freshly created', async () => {
    const h = await harness(
      { stage: 'auth_dispatching', auth_user_id: null, auth_created_at: null },
      true,
    );
    try {
      expect(await h.reconcile.reconcilePending()).toEqual({
        reconciled: 0,
        failed: 1,
        remaining: 1,
      });
      expect(h.updateMany).not.toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            event_type: 'provisioning_cleanup_required',
          }),
        }),
      );
      expect(h.deleteUser).not.toHaveBeenCalled();
    } finally {
      await h.module.close();
    }
  });

  it.each(invalid)(
    'W2-03a: cleanup holds an unproven identity before ban or deletion: %j',
    async (patch) => {
      const h = await harness(patch);
      const log = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      try {
        expect(await h.cleanup.repairPending()).toEqual({
          repaired: 0,
          failed: 1,
          remaining: 1,
        });
        expect(h.updateUserById).not.toHaveBeenCalled();
        expect(h.deleteUser).not.toHaveBeenCalled();
        expect(h.transaction).not.toHaveBeenCalled();
        expect(h.staffDelete).not.toHaveBeenCalled();
        expect(h.profileDelete).not.toHaveBeenCalled();
        expect(log).toHaveBeenCalledWith(
          expect.stringContaining('manual review required'),
        );
        expect(JSON.stringify(log.mock.calls)).not.toContain('foreign-id');
      } finally {
        await h.module.close();
      }
    },
  );

  it('W2-03a: a fresh response-loss identity remains held without its create receipt', async () => {
    const h = await harness({
      stage: 'auth_dispatching',
      auth_user_id: null,
      auth_created_at: null,
    });
    try {
      expect(await h.reconcile.reconcilePending()).toEqual({
        reconciled: 0,
        failed: 1,
        remaining: 1,
      });
      expect(h.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            metadata: expect.objectContaining({ stage: 'auth_indeterminate' }),
          }),
        }),
      );
    } finally {
      await h.module.close();
    }
  });

  it('W2-03a: cleanup still bans and deletes a durably proven fresh identity', async () => {
    const h = await harness();
    try {
      expect(await h.cleanup.repairPending()).toEqual({
        repaired: 1,
        failed: 0,
        remaining: 1,
      });
      expect(h.updateUserById).toHaveBeenCalledWith('foreign-id', {
        ban_duration: '876000h',
      });
      expect(h.deleteUser).toHaveBeenCalledWith('foreign-id');
      expect(h.staffDelete).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-b',
          OR: [{ user_id: 'foreign-id' }, { profile_id: 'foreign-id' }],
        },
      });
      expect(h.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ resolved: true }),
        }),
      );
    } finally {
      await h.module.close();
    }
  });
});
