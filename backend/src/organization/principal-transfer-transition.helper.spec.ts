import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  activateDuePrincipalTransfers,
  decidePrincipalTransfer,
} from './principal-transfer-transition.helper';
import type { PrincipalTransferRow } from './principal-transfer-transition.helper';

// Principal handover moves the `principal` user_role and schools.principal_id.
// Every state change here is a compare-and-set inside one transaction, so the
// contract under test is: a lost race must abort with a 409 and leave NO
// partial write, and every guard must be tenant-scoped (Prisma runs as
// service_role and bypasses RLS, so the explicit tenant_id is the only
// isolation).
describe('principal-transfer-transition.helper', () => {
  const tenantId = '11111111-1111-1111-1111-111111111111';
  const assignment = {
    id: 'principal-role-row',
    role: 'principal',
    organization_id: 'org-1',
  };

  const request = (
    overrides: Partial<PrincipalTransferRow> = {},
  ): PrincipalTransferRow => ({
    id: 'transfer-1',
    tenant_id: tenantId,
    from_principal_id: 'from-user',
    to_principal_id: 'to-user',
    reason: 'handover',
    effective_date: new Date('2026-08-01T00:00:00Z'),
    ...overrides,
  });

  // A fresh client per test: jest.clearAllMocks() clears CALLS but not
  // IMPLEMENTATIONS, so a shared `$transaction` stub would leak across tests.
  const makePrisma = () => ({
    user_roles: { findFirst: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  });

  /** A transaction client that walks a queue of per-call outcomes. */
  const makeTx = (
    claimCounts: Array<{ count: number }>,
    queryRawResults: unknown[],
  ) => {
    const updateMany = jest.fn();
    claimCounts.forEach((c) => updateMany.mockResolvedValueOnce(c));
    const inner = jest.fn();
    queryRawResults.forEach((r) => inner.mockResolvedValueOnce(r));
    // FR-003 authority-generation bump and the BFF-storage probe (feature 42
    // FR-016 role-removal assurance end) run raw SQL in the same transaction;
    // every other raw read walks the per-test queue.
    const $queryRaw = jest.fn((query: { strings?: readonly string[] }) => {
      const text = (query?.strings ?? []).join('?');
      if (text.includes('authority_generations'))
        return Promise.resolve([{ generation: 1n }]);
      if (text.includes('to_regclass') || text.includes('to_regprocedure')) {
        return Promise.resolve([{ installed: false }]);
      }
      return inner(query);
    });
    return {
      session_elevations: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      user_sessions: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      $executeRaw: jest.fn().mockResolvedValue(0),
      principal_transfer_requests: { updateMany },
      user_roles: {
        findFirst: jest.fn().mockResolvedValue(assignment),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn().mockResolvedValue({ id: 'granted-role' }),
      },
      $queryRaw,
    };
  };

  const runWith = (
    prisma: ReturnType<typeof makePrisma>,
    txs: unknown[],
  ): void => {
    let index = 0;
    prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
      cb(txs[index++]),
    );
  };

  describe('decidePrincipalTransfer', () => {
    it('409s a rejection whose request left pending, without resolving or moving any role', async () => {
      const prisma = makePrisma();
      // Lost the race: somebody cancelled/approved between read and this claim.
      const tx = makeTx([{ count: 0 }], []);
      runWith(prisma, [tx]);

      const error: unknown = await decidePrincipalTransfer(
        prisma as any,
        request(),
        'reviewer-1',
        false,
      ).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as Error).message).toBe(
        'Transfer request is no longer pending',
      );
      // The compare-and-set is scoped to the caller's tenant AND the source
      // state, so a cross-tenant id can never flip somebody else's request.
      expect(tx.principal_transfer_requests.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'transfer-1',
          tenant_id: tenantId,
          from_principal_id: 'from-user',
          status: 'pending',
        },
        data: expect.objectContaining({
          status: 'rejected',
          approved_by: 'reviewer-1',
        }),
      });
      // A rejection must not touch the school or the role graph at all.
      expect(tx.$queryRaw).not.toHaveBeenCalled();
      expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
      expect(tx.user_roles.create).not.toHaveBeenCalled();
      // No principal assignment is resolved on the rejection path.
      expect(prisma.user_roles.findFirst).not.toHaveBeenCalled();
    });

    it('409s an approval whose request vanished from the tenant, writing no status', async () => {
      const prisma = makePrisma();
      prisma.user_roles.findFirst.mockResolvedValue(assignment);
      // The tenant-scoped effective-date re-read returns nothing: the row was
      // deleted, or the id belongs to another tenant.
      const tx = makeTx([{ count: 1 }], [[]]);
      runWith(prisma, [tx]);

      const error: unknown = await decidePrincipalTransfer(
        prisma as any,
        request(),
        'reviewer-1',
        true,
      ).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as Error).message).toBe(
        'Transfer request is no longer available',
      );
      // Fail closed: no claim, no school update, no role grant.
      expect(tx.principal_transfer_requests.updateMany).not.toHaveBeenCalled();
      expect(tx.user_roles.create).not.toHaveBeenCalled();
      // The re-read itself is tenant-scoped.
      expect(tx.$queryRaw.mock.calls[0][0].values).toEqual([
        'transfer-1',
        tenantId,
      ]);
    });

    it('409s and rolls back when the activating row is completed by someone else', async () => {
      const prisma = makePrisma();
      prisma.user_roles.findFirst.mockResolvedValue(assignment);
      const tx = makeTx(
        // claim pending -> activating wins; activating -> approved loses.
        [{ count: 1 }, { count: 0 }],
        [
          [{ is_future: false }], // effective today
          [{ id: 'school-1' }], // school principal_id claimed
          [{ id: 'staff-to' }], // target is active staff
        ],
      );
      runWith(prisma, [tx]);

      const error: unknown = await decidePrincipalTransfer(
        prisma as any,
        request(),
        'reviewer-1',
        true,
      ).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as Error).message).toBe(
        'Transfer activation was concurrently changed',
      );
      // The role move already happened in this transaction — the throw is what
      // rolls it back, so it must be raised INSIDE the same $transaction.
      expect(tx.user_roles.create).toHaveBeenCalledTimes(1);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      // The completion write is tenant-scoped and compare-and-set on
      // 'activating', so a replayed request cannot double-approve.
      expect(tx.principal_transfer_requests.updateMany).toHaveBeenNthCalledWith(
        2,
        {
          where: {
            id: 'transfer-1',
            tenant_id: tenantId,
            status: 'activating',
          },
          data: expect.objectContaining({ status: 'approved' }),
        },
      );
    });
  });

  describe('activateDuePrincipalTransfers', () => {
    it('skips a row another worker already claimed and reports zero activations', async () => {
      const prisma = makePrisma();
      prisma.$queryRaw.mockResolvedValue([request()]);
      const tx = makeTx([{ count: 0 }], []);
      runWith(prisma, [tx]);

      await expect(activateDuePrincipalTransfers(prisma as any)).resolves.toBe(
        0,
      );

      // Losing the claim must stop before the school UPDATE, or two workers
      // would both hand the same school over.
      expect(tx.$queryRaw).not.toHaveBeenCalled();
      expect(tx.user_roles.findFirst).not.toHaveBeenCalled();
      expect(tx.user_roles.deleteMany).not.toHaveBeenCalled();
      expect(tx.user_roles.create).not.toHaveBeenCalled();
      // The due scan is bounded rather than unbounded.
      expect(prisma.$queryRaw.mock.calls[0][0].strings.join('')).toContain(
        'LIMIT 100',
      );
    });

    it('keeps activating the remaining due rows after one fails, then surfaces the failure', async () => {
      const prisma = makePrisma();
      prisma.$queryRaw.mockResolvedValue([
        request({ id: 'transfer-broken' }),
        request({ id: 'transfer-ok' }),
      ]);
      // Row 1: the school no longer names the source principal -> 409.
      const broken = makeTx([{ count: 1 }], [[]]);
      // Row 2: clean activation all the way through.
      const ok = makeTx(
        [{ count: 1 }, { count: 1 }],
        [[{ id: 'school-ok' }], [{ id: 'staff-to' }]],
      );
      runWith(prisma, [broken, ok]);

      const error: unknown = await activateDuePrincipalTransfers(
        prisma as any,
      ).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect((error as Error).message).toBe(
        'School principal assignment changed',
      );
      // One bad row must not silently abandon the rest of the due queue.
      expect(ok.user_roles.deleteMany).toHaveBeenCalledTimes(1);
      expect(ok.user_roles.create).toHaveBeenCalledTimes(1);
      expect(ok.principal_transfer_requests.updateMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'transfer-ok',
            tenant_id: tenantId,
            status: 'activating',
          }),
          data: expect.objectContaining({ status: 'approved' }),
        }),
      );
      expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    });

    it('surfaces the FIRST failure, not the last, when several due rows fail', async () => {
      const prisma = makePrisma();
      prisma.$queryRaw.mockResolvedValue([
        request({ id: 'transfer-a' }),
        request({ id: 'transfer-b' }),
      ]);
      // Row A: stale school claim -> ConflictException.
      const first = makeTx([{ count: 1 }], [[]]);
      // Row B: target is no longer active staff -> BadRequestException.
      const second = makeTx([{ count: 1 }], [[{ id: 'school-1' }], []]);
      runWith(prisma, [first, second]);

      const error: unknown = await activateDuePrincipalTransfers(
        prisma as any,
      ).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ConflictException);
      expect(error).not.toBeInstanceOf(BadRequestException);
      expect((error as Error).message).toBe(
        'School principal assignment changed',
      );
      // Row B was still attempted before the first error was rethrown.
      expect(second.$queryRaw).toHaveBeenCalledTimes(2);
      expect(second.user_roles.create).not.toHaveBeenCalled();
    });
  });
});
