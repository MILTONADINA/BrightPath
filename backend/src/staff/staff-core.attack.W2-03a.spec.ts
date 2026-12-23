import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { StaffCoreCrudService } from './staff-core-crud.service';
import { StaffCoreService } from './staff-core.service';
import { StaffSeatReservation } from './staff-seat-reservation.helper';
import { receiptStore } from '../common/provisioning-receipt.spec-helper';

jest.mock('../tenancy-lifecycle/quota-reservation.helper', () => ({
  ...jest.requireActual('../tenancy-lifecycle/quota-reservation.helper'),
  commitHeldSeatsInTransaction: jest.fn().mockResolvedValue(undefined),
}));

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
    full_name: 'Existing account',
    email: 'victim@example.test',
  };
  const snapshot = { ...victim };
  const userId = existing ? victim.id : 'fresh-account';
  const duplicate = new Prisma.PrismaClientKnownRequestError(
    'Unique constraint',
    {
      code: 'P2002',
      clientVersion: 'test',
      meta: { modelName: 'staff', target: ['user_id'] },
    },
  );
  const tx = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: userId }),
      upsert: jest.fn().mockResolvedValue(existing ? victim : { id: userId }),
    },
    public_users: {
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: userId }),
      upsert: jest.fn().mockResolvedValue({ id: userId }),
    },
    staff: {
      create: jest
        .fn()
        .mockRejectedValue(
          existing ? duplicate : new Error('database failure'),
        ),
    },
  };
  const prisma = {
    profiles: {
      findUnique: jest.fn(({ where }: { where: { id: string } }) =>
        Promise.resolve(
          where.id === 'own-create-id'
            ? null
            : where.id === userId
              ? attached
                ? victim
                : null
              : {
                  tenant_id: 'tenant-b',
                  organization_id: 'school-b',
                  school_id: null,
                },
        ),
      ),
    },
    public_users: { findUnique: jest.fn().mockResolvedValue(null) },
    organizations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'school-b' }),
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
      StaffCoreService,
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
      { provide: AuditService, useValue: {} },
      { provide: StaffCoreCrudService, useValue: {} },
      {
        provide: StaffSeatReservation,
        useValue: {
          holdOrCloseSaga: jest.fn().mockResolvedValue('held-seat'),
          guardEffect: (
            _tenant: string,
            _seat: string,
            _saga: string,
            effect: () => Promise<unknown>,
          ) => effect(),
          settleQuietly: jest.fn().mockResolvedValue(undefined),
        },
      },
    ],
  }).compile();
  const service = module.get(StaffCoreService);
  return {
    service,
    deleteUser,
    inviteUserByEmail,
    victim,
    snapshot,
    tx,
    module,
    receipts,
  };
}

beforeEach(() => {
  process.env.FRONTEND_URL = 'https://portal.example.test';
});

describe('W2-03a staff provisioning ownership', () => {
  it.each(['concurrent', 'equal'])(
    'R3 staff: %s foreign creation is held despite echoed metadata',
    async (timing) => {
      const h = await harness(true, false, true, timing);
      try {
        await expect(
          h.service.create(
            {
              email: 'victim@example.test',
              fullName: 'New staff',
              hireDate: '2026-01-01',
              role: 'teacher',
            },
            'admin-b',
            'tenant-b',
          ),
        ).rejects.toMatchObject({ reconciliationId: expect.any(String) });
        expect(h.deleteUser).not.toHaveBeenCalled();
        expect(h.tx.staff.create).not.toHaveBeenCalled();
        expect(h.receipts.current()?.resolved).toBe(false);
      } finally {
        await h.module.close();
      }
    },
  );
  it.each([true, false])(
    'W2-03a: staff holds an unattached identity without creation proof (old=%s)',
    async (old) => {
      const h = await harness(old, false, old);
      try {
        await expect(
          h.service.create(
            {
              email: 'victim@example.test',
              fullName: 'New staff',
              hireDate: '2026-01-01',
              role: 'teacher',
            },
            'admin-b',
            'tenant-b',
          ),
        ).rejects.toMatchObject({ reconciliationId: expect.any(String) });
        expect(h.tx.staff.create).not.toHaveBeenCalled();
        expect(h.deleteUser).not.toHaveBeenCalled();
        expect(h.victim).toEqual(h.snapshot);
      } finally {
        await h.module.close();
      }
    },
  );
  it('W2-03a: tenant-B admin cannot delete an existing tenant-A account returned by an invite', async () => {
    const h = await harness(true);
    try {
      const error: unknown = await h.service
        .create(
          {
            email: 'victim@example.test',
            fullName: 'Attacker supplied name',
            hireDate: '2026-01-01',
            role: 'teacher',
          },
          'admin-b',
          'tenant-b',
        )
        .catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(HttpException);
      if (!(error instanceof HttpException)) throw error;
      expect(error.getStatus()).toBeGreaterThanOrEqual(400);
      expect(error.getStatus()).toBeLessThan(600);
      expect(h.inviteUserByEmail).toHaveBeenCalledTimes(0);
      expect(h.tx.staff.create).not.toHaveBeenCalled();
      expect(h.victim).toEqual(h.snapshot);
      expect(h.deleteUser).not.toHaveBeenCalled();
    } finally {
      await h.module.close();
    }
  });

  it('W2-03a: a genuinely fresh staff identity is still compensated after a domain failure', async () => {
    const h = await harness(false);
    try {
      await expect(
        h.service.create(
          {
            email: 'victim@example.test',
            fullName: 'New staff',
            hireDate: '2026-01-01',
            role: 'teacher',
          },
          'admin-b',
          'tenant-b',
        ),
      ).rejects.toBeInstanceOf(HttpException);
      expect(h.deleteUser).toHaveBeenCalledWith('fresh-account');
    } finally {
      await h.module.close();
    }
  });
});
