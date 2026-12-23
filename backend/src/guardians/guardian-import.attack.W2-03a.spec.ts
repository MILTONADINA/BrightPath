import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GuardianImportService } from './guardian-import.service';
import { receiptStore } from '../common/provisioning-receipt.spec-helper';

async function harness(
  existing: boolean,
  attached = existing,
  marker = true,
  timing = 'old',
) {
  const receipts = receiptStore();
  const victim = {
    id: 'tenant-a-account',
    tenant_id: 'tenant-a',
    email: 'victim@example.test',
    full_name: 'Existing guardian',
  };
  const snapshot = { ...victim };
  const userId = existing ? victim.id : 'fresh-account';
  const failure = new Prisma.PrismaClientKnownRequestError(
    'Unique constraint',
    {
      code: 'P2002',
      clientVersion: 'test',
      meta: { modelName: 'profiles', target: ['id'] },
    },
  );
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest
      .fn()
      .mockResolvedValue([{ id: 'child-b', organization_id: 'school-b' }]),
    guardians: { findMany: jest.fn().mockResolvedValue([]) },
    profiles: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockRejectedValue(failure),
    },
  };
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue(attached ? victim : null),
    },
    public_users: { findUnique: jest.fn().mockResolvedValue(null) },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: 'child-b', organization_id: 'school-b' }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: 'school-b' }]),
    },
    security_audit_events: receipts,
    $transaction: jest.fn(
      async (work: (client: typeof tx) => Promise<unknown>) => work(tx),
    ),
  };
  const deleteUser = jest.fn().mockResolvedValue({ error: null });
  const inviteUserByEmail = jest.fn(
    async (_email: string, options: { data: Record<string, unknown> }) => ({
      data: {
        user: {
          id: userId,
          email: victim.email,
          created_at:
            timing === 'equal' || timing === 'concurrent'
              ? new Date(
                  Date.parse(
                    String(receipts.current()?.metadata.attempt_started_at),
                  ) + (timing === 'concurrent' ? 1 : 0),
                ).toISOString()
              : existing
                ? '2025-01-01T00:00:00Z'
                : new Date().toISOString(),
          email_confirmed_at: null,
          user_metadata: marker ? options.data : {},
        },
      },
      error: null,
    }),
  );
  const module = await Test.createTestingModule({
    providers: [
      GuardianImportService,
      { provide: PrismaService, useValue: prisma },
      {
        provide: 'SUPABASE_CLIENT',
        useValue: {
          auth: {
            admin: {
              inviteUserByEmail,
              deleteUser,
              createUser: jest.fn(
                async ({
                  email,
                  user_metadata,
                }: {
                  email: string;
                  user_metadata: Record<string, unknown>;
                }) => ({
                  data: {
                    user: {
                      id: timing === 'old' ? userId : 'own-create-id',
                      email,
                      created_at:
                        existing && timing === 'old'
                          ? '2025-01-01T00:00:00Z'
                          : new Date().toISOString(),
                      user_metadata: marker ? user_metadata : {},
                    },
                  },
                  error: null,
                }),
              ),
            },
          },
        },
      },
    ],
  }).compile();
  return {
    service: module.get(GuardianImportService),
    module,
    deleteUser,
    inviteUserByEmail,
    victim,
    snapshot,
    tx,
    failure,
    receipts,
  };
}

const dto = {
  email: 'victim@example.test',
  first_name: 'Imported',
  last_name: 'Guardian',
  admission_number: 'ADM-B',
  relationship: 'parent',
  phone: '+254000000001',
};

beforeEach(() => {
  process.env.FRONTEND_URL = 'https://portal.example.test';
});

describe('W2-03a guardian provisioning ownership', () => {
  it.each(['concurrent', 'equal'])(
    'R3 guardian: %s foreign creation is held despite echoed metadata',
    async (timing) => {
      const h = await harness(true, false, true, timing);
      try {
        await expect(
          h.service.importLink(dto, 'admin-b', 'tenant-b'),
        ).rejects.toMatchObject({ reconciliationId: expect.any(String) });
        expect(h.deleteUser).not.toHaveBeenCalled();
        expect(h.tx.profiles.create).not.toHaveBeenCalled();
        expect(h.receipts.current()?.resolved).toBe(false);
      } finally {
        await h.module.close();
      }
    },
  );
  it.each([true, false])(
    'W2-03a: guardian holds an unattached identity without creation proof (old=%s)',
    async (old) => {
      const h = await harness(old, false, old);
      try {
        await expect(
          h.service.importLink(dto, 'admin-b', 'tenant-b'),
        ).rejects.toMatchObject({ reconciliationId: expect.any(String) });
        expect(h.tx.profiles.create).not.toHaveBeenCalled();
        expect(h.deleteUser).not.toHaveBeenCalled();
        expect(h.victim).toEqual(h.snapshot);
      } finally {
        await h.module.close();
      }
    },
  );
  it('W2-03a: tenant-B admin cannot delete an existing tenant-A account on profile collision', async () => {
    const h = await harness(true);
    try {
      await expect(
        h.service.importLink(dto, 'admin-b', 'tenant-b'),
      ).rejects.toEqual(
        new ConflictException('Account provisioning is not permitted'),
      );
      expect(h.inviteUserByEmail).toHaveBeenCalledTimes(0);
      expect(h.tx.profiles.create).not.toHaveBeenCalled();
      expect(h.victim).toEqual(h.snapshot);
      expect(h.deleteUser).not.toHaveBeenCalled();
      expect(h.receipts.current()).toMatchObject({
        resolved: true,
        metadata: { stage: 'failed' },
      });
    } finally {
      await h.module.close();
    }
  });

  it('W2-03a: a genuinely fresh guardian identity is still compensated after a domain failure', async () => {
    const h = await harness(false);
    try {
      await expect(
        h.service.importLink(dto, 'admin-b', 'tenant-b'),
      ).rejects.toBe(h.failure);
      expect(h.deleteUser).toHaveBeenCalledWith('fresh-account');
    } finally {
      await h.module.close();
    }
  });
});
