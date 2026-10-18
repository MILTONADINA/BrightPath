import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { LeaveBalanceService } from './leave-balance.service';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * LeaveBalanceService — the row-materialising (non-transactional) balance path.
 *
 * Three things decide correctness here and none of them were pinned:
 *  1. TENANT SCOPE. Prisma runs as service_role and bypasses RLS, so the
 *     `tenant_id` inside the compound unique key is the ONLY thing stopping one
 *     school from reading/spending another school's leave allocation.
 *  2. AN ERROR MUST NOT LOOK LIKE AN EMPTY BALANCE. A non-P2002 failure has to
 *     propagate, and a P2002 re-fetch that comes back empty has to fail loudly —
 *     silently returning a 0-day balance would tell staff "Insufficient leave
 *     balance" for leave they actually have.
 *  3. DEBIT vs REFUND DIRECTION. updateBalance spends days, refundBalance
 *     returns them; swapping the increment/decrement pair silently gives away
 *     (or eats) leave entitlement.
 *
 * The transactional sibling path is covered by leave-balance-tx.helper.spec.ts.
 */
describe('LeaveBalanceService', () => {
  const TENANT = 'tenant-1';
  const STAFF = 'staff-1';
  const YEAR = new Date().getFullYear();

  let service: LeaveBalanceService;
  let findUnique: jest.Mock;
  let create: jest.Mock;
  let update: jest.Mock;

  const row = (over: Record<string, unknown> = {}) => ({
    id: 'bal-1',
    tenant_id: TENANT,
    staff_id: STAFF,
    leave_type: 'annual',
    year: YEAR,
    total_days: 21,
    used_days: 0,
    remaining_days: 21,
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    updated_at: new Date('2026-01-01T00:00:00.000Z'),
    ...over,
  });

  const compoundKey = (leaveType: string, tenantId = TENANT, year = YEAR) => ({
    tenant_id_staff_id_leave_type_year: {
      tenant_id: tenantId,
      staff_id: STAFF,
      leave_type: leaveType,
      year,
    },
  });

  beforeEach(async () => {
    findUnique = jest.fn().mockResolvedValue(null);
    create = jest.fn();
    update = jest.fn();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LeaveBalanceService,
        {
          provide: PrismaService,
          useValue: { staff_leave_balances: { findUnique, create, update } },
        },
      ],
    }).compile();

    service = module.get(LeaveBalanceService);
  });

  afterEach(() => jest.clearAllMocks());

  // ── getOrCreateBalance: allocation table + tenant scope ──────────────────

  it('materialises a missing row with the documented allocation, scoped to the caller tenant', async () => {
    create.mockResolvedValue(row({ leave_type: 'bereavement', total_days: 5 }));

    const balance = await service.getOrCreateBalance(
      STAFF,
      'bereavement',
      TENANT,
    );

    // The lookup is tenant-scoped — without tenant_id in the key, service_role
    // would resolve another school's row.
    expect(findUnique).toHaveBeenCalledWith({ where: compoundKey('bereavement') }); // prettier-ignore
    // 'bereavement' must NOT materialise at 0 days: that made every request of
    // an offered leave type fail with 'Insufficient leave balance'.
    expect(create).toHaveBeenCalledWith({
      data: {
        staff_id: STAFF,
        leave_type: 'bereavement',
        tenant_id: TENANT,
        year: YEAR,
        total_days: 5,
        used_days: 0,
        remaining_days: 5,
      },
    });
    expect(balance.total_days).toBe(5);
  });

  it('falls back to a 0-day allocation for a leave type outside the table', async () => {
    create.mockResolvedValue(
      row({ leave_type: 'sabbatical', total_days: 0, remaining_days: 0 }),
    );

    await service.getOrCreateBalance(STAFF, 'sabbatical', TENANT);

    // defaultDays['sabbatical'] is undefined → the `|| 0` arm.
    expect(create.mock.calls[0][0].data.total_days).toBe(0);
    expect(create.mock.calls[0][0].data.remaining_days).toBe(0);
  });

  it('honours an explicit year so a check/debit/refund all hit the same row', async () => {
    findUnique.mockResolvedValue(row({ year: 2027 }));

    await service.getOrCreateBalance(STAFF, 'annual', TENANT, 2027);

    expect(findUnique).toHaveBeenCalledWith({
      where: compoundKey('annual', TENANT, 2027),
    });
    expect(create).not.toHaveBeenCalled();
  });

  // ── getOrCreateBalance: failure must not read as an empty balance ────────

  it('re-fetches the winning row when a concurrent first-load loses the P2002 race', async () => {
    const p2002 = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });
    create.mockRejectedValueOnce(p2002);
    // 1st: nothing yet. 2nd: the row the concurrent request committed.
    findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row({ id: 'winner' }));

    const balance = await service.getOrCreateBalance(STAFF, 'annual', TENANT);

    expect(balance.id).toBe('winner');
    // The re-fetch stays tenant-scoped too.
    expect(findUnique).toHaveBeenCalledTimes(2);
    expect(findUnique).toHaveBeenLastCalledWith({
      where: compoundKey('annual'),
    });
  });

  it('propagates a NON-P2002 create failure instead of treating it as a race', async () => {
    const p1001 = new Prisma.PrismaClientKnownRequestError('unreachable', {
      code: 'P1001',
      clientVersion: 'test',
    });
    create.mockRejectedValueOnce(p1001);

    await expect(
      service.getOrCreateBalance(STAFF, 'annual', TENANT),
    ).rejects.toBe(p1001);

    // A connection failure must not be silently re-read as "row exists":
    // exactly one lookup, and no fabricated balance handed back.
    expect(findUnique).toHaveBeenCalledTimes(1);
  });

  it('propagates a plain (non-Prisma) create failure untouched', async () => {
    const boom = new Error('boom');
    create.mockRejectedValueOnce(boom);

    await expect(
      service.getOrCreateBalance(STAFF, 'annual', TENANT),
    ).rejects.toBe(boom);
    expect(findUnique).toHaveBeenCalledTimes(1);
  });

  it('fails loudly when the P2002 re-fetch resolves nothing — never a silent 0-day balance', async () => {
    create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    findUnique.mockResolvedValue(null); // both the first read and the re-fetch

    await expect(
      service.getOrCreateBalance(STAFF, 'annual', TENANT),
    ).rejects.toThrow('Leave balance could not be resolved');

    // Nothing was written, and no zero-day stand-in was returned.
    expect(create).toHaveBeenCalledTimes(1);
    expect(update).not.toHaveBeenCalled();
  });

  // ── getBalance: the full offered set ─────────────────────────────────────

  it('returns one row per offered leave type, each resolved in-tenant', async () => {
    findUnique.mockImplementation(
      ({
        where,
      }: {
        where: { tenant_id_staff_id_leave_type_year: { leave_type: string } };
      }) =>
        Promise.resolve(
          row({
            leave_type: where.tenant_id_staff_id_leave_type_year.leave_type,
          }),
        ),
    );

    const balances = await service.getBalance(STAFF, TENANT);

    expect(balances.map((b) => b.leave_type)).toEqual([
      'annual',
      'sick',
      'maternity',
      'paternity',
      'unpaid',
      'bereavement',
      'study',
      'other',
    ]);
    expect(create).not.toHaveBeenCalled();
    for (const call of findUnique.mock.calls) {
      expect(call[0].where.tenant_id_staff_id_leave_type_year.tenant_id).toBe(
        TENANT,
      );
    }
  });

  // ── updateBalance / refundBalance: direction of travel ───────────────────

  it('updateBalance SPENDS days: used up, remaining down, on the in-tenant row', async () => {
    findUnique.mockResolvedValue(row({ id: 'bal-7' }));
    update.mockResolvedValue(row({ id: 'bal-7', used_days: 5, remaining_days: 16 })); // prettier-ignore

    const result = await service.updateBalance(STAFF, 'annual', 5, TENANT);

    expect(findUnique).toHaveBeenCalledWith({ where: compoundKey('annual') });
    expect(update).toHaveBeenCalledWith({
      where: { id: 'bal-7' },
      data: {
        used_days: { increment: 5 },
        remaining_days: { decrement: 5 },
      },
    });
    expect(result.remaining_days).toBe(16);
  });

  it('refundBalance GIVES days back: used down, remaining up (the exact inverse)', async () => {
    findUnique.mockResolvedValue(row({ id: 'bal-7', used_days: 5, remaining_days: 16 })); // prettier-ignore
    update.mockResolvedValue(row({ id: 'bal-7', used_days: 1, remaining_days: 20 })); // prettier-ignore

    const result = await service.refundBalance(STAFF, 'annual', 4, TENANT);

    expect(update).toHaveBeenCalledWith({
      where: { id: 'bal-7' },
      data: {
        used_days: { decrement: 4 },
        remaining_days: { increment: 4 },
      },
    });
    expect(result.used_days).toBe(1);
  });

  it('updateBalance materialises the row first when the staff member has no balance yet', async () => {
    findUnique.mockResolvedValue(null);
    create.mockResolvedValue(row({ id: 'fresh' }));
    update.mockResolvedValue(row({ id: 'fresh', used_days: 2, remaining_days: 19 })); // prettier-ignore

    await service.updateBalance(STAFF, 'annual', 2, TENANT);

    expect(create).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith({
      where: { id: 'fresh' },
      data: {
        used_days: { increment: 2 },
        remaining_days: { decrement: 2 },
      },
    });
  });

  it('does NOT write when the balance row cannot be resolved', async () => {
    create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    findUnique.mockResolvedValue(null);

    await expect(
      service.refundBalance(STAFF, 'annual', 3, TENANT),
    ).rejects.toThrow('Leave balance could not be resolved');
    expect(update).not.toHaveBeenCalled();
  });
});
