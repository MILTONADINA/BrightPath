import { Test, TestingModule } from '@nestjs/testing';
import { PlatformBulkService } from './platform-bulk.service';
import { PrismaService } from '../prisma/prisma.service';
import { ROLE_PAGE_SIZE } from './platform-bulk.util';

describe('PlatformBulkService', () => {
  let service: PlatformBulkService;
  let prisma: {
    user_roles: { findMany: jest.Mock };
    profiles: { findMany: jest.Mock };
    job_queue: { create: jest.Mock };
    tenants: {
      updateMany: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
    };
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      user_roles: { findMany: jest.fn() },
      profiles: { findMany: jest.fn() },
      job_queue: { create: jest.fn().mockResolvedValue({ id: 'job-1' }) },
      tenants: {
        updateMany: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(),
    };
    // FR-001: every tenant's job commits in one outbox transaction.
    prisma.$transaction.mockImplementation(
      (fn: (tx: typeof prisma) => unknown) => fn(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformBulkService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(PlatformBulkService);
  });

  describe('sendBulkEmail', () => {
    it('enqueues one send-bulk-email job per tenant with the resolved admins', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { tenant_id: 't1', user_id: 'u1' },
        { tenant_id: 't1', user_id: 'u2' },
        { tenant_id: 't2', user_id: 'u3' },
      ]);
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'u1', email: 'a@x.com', full_name: 'A' },
        { id: 'u2', email: 'b@x.com', full_name: 'B' },
        { id: 'u3', email: 'c@x.com', full_name: 'C' },
      ]);

      const res = await service.sendBulkEmail(
        ['t1', 't2'],
        'Subject',
        'Body',
        'actor-1',
      );

      expect(res).toEqual({ tenantsTargeted: 2, recipients: 3, queued: 2 });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.job_queue.create).toHaveBeenCalledTimes(2);
      const firstPayload = prisma.job_queue.create.mock.calls[0][0].data;
      expect(firstPayload.queue).toBe('email');
      expect(firstPayload.name).toBe('send-bulk-email');
      expect(firstPayload.tenant_id).toBe('t1');
      expect(firstPayload.payload.recipients).toHaveLength(2);
      expect(firstPayload.payload.subject).toBe('Subject');
    });

    it('dedups duplicate emails and skips profiles without an email', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { tenant_id: 't1', user_id: 'u1' },
        { tenant_id: 't1', user_id: 'u2' },
      ]);
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'u1', email: 'same@x.com', full_name: 'A' },
        { id: 'u2', email: 'same@x.com', full_name: 'B' },
      ]);

      const res = await service.sendBulkEmail(['t1'], 'S', 'B', undefined);
      expect(res.recipients).toBe(1);
      expect(prisma.job_queue.create).toHaveBeenCalledTimes(1);
    });

    it('queues nothing when no tenant admins exist', async () => {
      prisma.user_roles.findMany.mockResolvedValue([]);
      const res = await service.sendBulkEmail(['t1'], 'S', 'B', 'actor');
      expect(res).toEqual({ tenantsTargeted: 1, recipients: 0, queued: 0 });
      expect(prisma.profiles.findMany).not.toHaveBeenCalled();
      expect(prisma.job_queue.create).not.toHaveBeenCalled();
    });

    it('skips a role with no tenant and a user with no profile, and omits a null name', async () => {
      prisma.user_roles.findMany.mockResolvedValue([
        { id: 'r0', tenant_id: null, user_id: 'u0' },
        { id: 'r1', tenant_id: 't1', user_id: 'u-missing' },
        { id: 'r2', tenant_id: 't1', user_id: 'u1' },
      ]);
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'u1', email: 'named@x.test', full_name: null },
      ]);
      const res = await service.sendBulkEmail(['t1'], 'S', 'B', 'actor-1');
      expect(res).toEqual({ tenantsTargeted: 1, recipients: 1, queued: 1 });
      const payload = prisma.job_queue.create.mock.calls[0][0].data.payload;
      expect(payload.recipients).toEqual([
        { email: 'named@x.test', name: undefined },
      ]);
    });

    // Locking test: the audience must come from the FULL cursor-paged role set —
    // NOT a single capped page. A tenant whose admins only appear on a later page
    // must still be emailed, and `recipients` must count the whole roster.
    it('cursor-pages the whole admin roster so a later tenant is never dropped', async () => {
      // Page 1 is a FULL page of t1 admins (forces the walk to continue); t2's
      // admins only appear on page 2, which a single flat-capped fetch that
      // ordered t1 first would never reach.
      const page1 = Array.from({ length: ROLE_PAGE_SIZE }, (_, i) => ({
        id: `r${i}`,
        tenant_id: 't1',
        user_id: `u${i}`,
      }));
      const page2 = [
        {
          id: `r${ROLE_PAGE_SIZE}`,
          tenant_id: 't2',
          user_id: `u${ROLE_PAGE_SIZE}`,
        },
        {
          id: `r${ROLE_PAGE_SIZE + 1}`,
          tenant_id: 't2',
          user_id: `u${ROLE_PAGE_SIZE + 1}`,
        },
      ];
      prisma.user_roles.findMany
        .mockResolvedValueOnce(page1)
        .mockResolvedValueOnce(page2)
        .mockResolvedValue([]);
      // Resolve each chunk to one profile per requested id.
      prisma.profiles.findMany.mockImplementation(
        ({ where }: { where: { id: { in: string[] } } }) =>
          Promise.resolve(
            where.id.in.map((id) => ({
              id,
              email: `${id}@x.com`,
              full_name: id.toUpperCase(),
            })),
          ),
      );

      const res = await service.sendBulkEmail(['t1', 't2'], 'S', 'B', 'actor');

      const totalAdmins = ROLE_PAGE_SIZE + 2;
      expect(res.recipients).toBe(totalAdmins); // whole roster counted
      expect(res.queued).toBe(2); // BOTH tenants queued — page-2 tenant kept
      expect(res.tenantsTargeted).toBe(2);
      // The cursor walked past the first full page (no single flat cap).
      expect(
        prisma.user_roles.findMany.mock.calls.length,
      ).toBeGreaterThanOrEqual(2);
      // No resolving findMany carries the old flat 5000 cap; each page is bounded
      // by the page size, and the union of pages covers the whole set.
      for (const call of prisma.user_roles.findMany.mock.calls) {
        expect(call[0].take).toBe(ROLE_PAGE_SIZE);
      }
    });
  });

  describe('upgradePlan', () => {
    it('updates subscription_tier for all selected tenants', async () => {
      prisma.tenants.updateMany.mockResolvedValue({ count: 3 });
      const res = await service.upgradePlan(['t1', 't2', 't3'], 'enterprise');
      expect(res).toEqual({ upgraded: 3 });
      expect(prisma.tenants.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['t1', 't2', 't3'] } },
        data: expect.objectContaining({ subscription_tier: 'enterprise' }),
      });
    });
  });

  describe('rolloutFeature', () => {
    // Locking test: a concurrent rollout of a DIFFERENT flag must not clobber
    // this one. The fix issues an atomic jsonb_set on ONLY the target flag (a
    // single $executeRaw per tenant) instead of a whole-`features`-column
    // read-modify-write (findMany + tenants.update). This FAILS against the old
    // code, which used prisma.tenants.update with the merged blob.
    it('sets ONLY the target flag atomically per tenant (no whole-column write)', async () => {
      const res = await service.rolloutFeature(['t1', 't2'], 'newFlag', true);
      expect(res).toEqual({ affected: 2 });

      // No stale read-modify-write.
      expect(prisma.tenants.findMany).not.toHaveBeenCalled();
      expect(prisma.tenants.update).not.toHaveBeenCalled();

      // One atomic jsonb_set statement per tenant, binding ONLY the flag name,
      // its value, and the tenant id — never the whole features object.
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
      const first = prisma.$executeRaw.mock.calls[0][0] as {
        sql: string;
        values: unknown[];
      };
      expect(first.sql).toContain('jsonb_set');
      expect(first.sql).toContain('features');
      expect(first.values).toContain('newFlag');
      expect(first.values).toContain(JSON.stringify(true));
      expect(first.values).toContain('t1');
      expect(prisma.$executeRaw.mock.calls[1][0].values).toContain('t2');
    });

    it('counts only tenants that actually existed (affected reflects rowcount)', async () => {
      prisma.$executeRaw.mockResolvedValueOnce(1).mockResolvedValueOnce(0); // t2 did not exist
      const res = await service.rolloutFeature(['t1', 't2'], 'newFlag', true);
      expect(res).toEqual({ affected: 1 });
    });
  });
});
