import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { BoardingWardenAllocationsService } from './boarding-warden-allocations.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R85-xx regression: the warden allocation lifecycle must run against the
 * boarding_house_allocations subsystem (house-level), not the dormitory
 * bed_allocations subsystem. These tests pin tenant-scoped, parameter-bound
 * $queryRaw for the create/list-pending/transition handlers.
 */
describe('BoardingWardenAllocationsService (R85-xx)', () => {
  let service: BoardingWardenAllocationsService;
  const queryRaw = jest.fn();
  const executeRaw = jest.fn().mockResolvedValue(1);
  const mockPrisma = {
    $queryRaw: queryRaw,
    $executeRaw: executeRaw,
    $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(mockPrisma)),
    academic_years: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BoardingWardenAllocationsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(BoardingWardenAllocationsService);
  });

  afterEach(() => jest.clearAllMocks());

  const callValues = (i: number) =>
    queryRaw.mock.calls[i][0].values as unknown[];
  const callSql = (i: number) => queryRaw.mock.calls[i][0].strings.join('');

  it('listPending scopes to the tenant and queries boarding_house_allocations', async () => {
    queryRaw.mockResolvedValue([]);
    await service.listPending('tenant-1');
    expect(callValues(0)).toContain('tenant-1');
    expect(callSql(0)).toContain('boarding_house_allocations');
    expect(callSql(0)).not.toContain('bed_allocations');
    expect(callSql(0)).toMatch(
      /JOIN public\.academic_years y[\s\S]*y\.is_current = true/,
    );
  });

  it('create tenant-guards the student then the house then inserts a pending row', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'stu-1', organization_id: 'org-1' }]) // student guard
      .mockResolvedValueOnce([{ id: 'bh1', organization_id: 'org-1' }]) // house guard
      .mockResolvedValueOnce([{ id: 'stu-1' }]) // tx live-student row lock
      .mockResolvedValueOnce([{ id: 'ay-1' }]) // tx current-year row lock
      .mockResolvedValueOnce([{ id: 'al1', status: 'pending' }]); // insert
    const result = await service.create('tenant-4', {
      studentId: 'stu-1',
      boardingHouseId: 'bh1',
      roomNumber: 'R101',
      academicYearId: 'ay-1',
    });
    expect(queryRaw).toHaveBeenCalledTimes(5);
    // student guard scopes to caller tenant
    expect(callValues(0)).toEqual(
      expect.arrayContaining(['stu-1', 'tenant-4']),
    );
    // house guard scopes to caller tenant
    expect(callValues(1)).toEqual(expect.arrayContaining(['bh1', 'tenant-4']));
    expect(mockPrisma.academic_years.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-4', is_current: true },
      select: { id: true },
    });
    // insert stamps the JWT tenant + validated ids, status 'pending'
    expect(callSql(4)).toContain(
      'INSERT INTO public.boarding_house_allocations',
    );
    const insertValues = callValues(4);
    expect(insertValues).toEqual(
      expect.arrayContaining(['tenant-4', 'stu-1', 'bh1', 'R101', 'ay-1']),
    );
    expect(result).toEqual({ id: 'al1', status: 'pending' });
    // boarding_house_allocations has no unique key. The natural-key advisory
    // lock is what makes concurrent INSERT…WHERE NOT EXISTS requests serialize.
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(executeRaw.mock.calls[0][0].strings.join('')).toContain(
      'pg_advisory_xact_lock',
    );
    expect(executeRaw.mock.calls[0][0].values).toContain(
      'boarding-house-student:tenant-4:stu-1:ay-1',
    );
  });

  it('create rejects a cross-tenant student before touching the house or insert', async () => {
    queryRaw.mockResolvedValueOnce([]); // student guard miss
    await expect(
      service.create('tenant-A', {
        studentId: 'foreign-stu',
        boardingHouseId: 'bh1',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('create rejects a cross-tenant boarding house before inserting', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'stu-1' }]) // student ok
      .mockResolvedValueOnce([]); // house miss
    await expect(
      service.create('tenant-A', {
        studentId: 'stu-1',
        boardingHouseId: 'foreign-house',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(queryRaw).toHaveBeenCalledTimes(2);
  });

  it('create binds a null room and derives the current year when omitted', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'stu-1' }])
      .mockResolvedValueOnce([{ id: 'bh1' }])
      .mockResolvedValueOnce([{ id: 'stu-1' }])
      .mockResolvedValueOnce([{ id: 'ay-1' }])
      .mockResolvedValueOnce([{ id: 'al2' }]);
    await service.create('tenant-4', {
      studentId: 'stu-1',
      boardingHouseId: 'bh1',
    });
    const insertValues = callValues(4);
    expect(insertValues).toContain(null);
    expect(insertValues).toContain('ay-1');
    expect(executeRaw.mock.calls[0][0].values).toContain(
      'boarding-house-student:tenant-4:stu-1:ay-1',
    );
  });

  it('create rejects a caller-supplied year that is not the tenant current year', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'stu-1' }])
      .mockResolvedValueOnce([{ id: 'bh1' }]);

    await expect(
      service.create('tenant-4', {
        studentId: 'stu-1',
        boardingHouseId: 'bh1',
        academicYearId: 'attacker-partition',
      }),
    ).rejects.toThrow(
      "Academic year must be the tenant's current academic year",
    );
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('create rechecks and locks the live student after its preflight guard', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'stu-1' }])
      .mockResolvedValueOnce([{ id: 'bh1' }])
      // Withdrawal committed while create waited on its natural-key lock.
      .mockResolvedValueOnce([]);

    await expect(
      service.create('tenant-4', {
        studentId: 'stu-1',
        boardingHouseId: 'bh1',
      }),
    ).rejects.toThrow('Student not found');
    expect(callSql(2)).toContain('deleted_at IS NULL');
    expect(callSql(2)).toContain('FOR UPDATE');
    expect(queryRaw).toHaveBeenCalledTimes(3);
    expect(
      queryRaw.mock.calls.some(([query]) =>
        query.strings
          .join('')
          .includes('INSERT INTO public.boarding_house_allocations'),
      ),
    ).toBe(false);
  });

  it('create locks and rechecks the selected year after its current-year lookup', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'stu-1' }])
      .mockResolvedValueOnce([{ id: 'bh1' }])
      .mockResolvedValueOnce([{ id: 'stu-1' }])
      // Year rollover committed while create waited on its natural-key lock.
      .mockResolvedValueOnce([]);

    await expect(
      service.create('tenant-4', {
        studentId: 'stu-1',
        boardingHouseId: 'bh1',
      }),
    ).rejects.toThrow('Academic year changed; retry the request');
    expect(callSql(3)).toContain('is_current = true');
    expect(callSql(3)).toContain('FOR UPDATE');
    expect(queryRaw).toHaveBeenCalledTimes(4);
    expect(
      queryRaw.mock.calls.some(([query]) =>
        query.strings
          .join('')
          .includes('INSERT INTO public.boarding_house_allocations'),
      ),
    ).toBe(false);
  });

  it('create rejects when the tenant has no current academic year', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'stu-1' }])
      .mockResolvedValueOnce([{ id: 'bh1' }]);
    mockPrisma.academic_years.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.create('tenant-4', {
        studentId: 'stu-1',
        boardingHouseId: 'bh1',
      }),
    ).rejects.toThrow('No current academic year found for tenant');
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('R74: create dedups an already-allocated student for the same year (INSERT…WHERE NOT EXISTS → 0 rows → BadRequest)', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'stu-1' }]) // student ok
      .mockResolvedValueOnce([{ id: 'bh1' }]) // house ok
      .mockResolvedValueOnce([{ id: 'stu-1' }]) // tx live-student row lock
      .mockResolvedValueOnce([{ id: 'ay-1' }]) // tx current-year row lock
      .mockResolvedValueOnce([]); // insert matched 0 rows (already allocated)
    await expect(
      service.create('tenant-4', {
        studentId: 'stu-1',
        boardingHouseId: 'bh1',
        academicYearId: 'ay-1',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    // The INSERT carries the year-scoped dedup guard so a second active/pending
    // allocation for the same student+year cannot be created.
    expect(callSql(4)).toContain('AND NOT EXISTS');
    expect(callSql(4)).toContain('academic_year_id =');
  });

  it('transition compare-and-sets pending -> active scoped by tenant', async () => {
    queryRaw
      .mockResolvedValueOnce([
        {
          boarding_house_id: 'bh1',
          academic_year_id: 'ay-1',
          student_id: 'stu-1',
          organization_id: 'org-1',
        },
      ])
      .mockResolvedValueOnce([{ id: 'stu-1' }])
      .mockResolvedValueOnce([{ id: 'ay-1' }])
      .mockResolvedValueOnce([{ id: 'al1', status: 'active' }]);
    const result = await service.transition('al1', 'tenant-4', 'active');
    expect(callSql(3)).toContain('UPDATE public.boarding_house_allocations');
    expect(callSql(3)).toContain("status = 'pending'");
    // A soft-deleted student has no live allocation to approve even though the
    // retained raw allocation row itself still says pending.
    expect(callSql(0)).toMatch(
      /JOIN public\.students[\s\S]*deleted_at IS NULL/,
    );
    // Retained pending requests from a prior year must not be directly
    // approved by ID after they disappear from the current-year queue.
    expect(callSql(0)).toMatch(
      /JOIN public\.academic_years y[\s\S]*y\.is_current = true/,
    );
    // The live-student predicate must be on the UPDATE too: candidate selection
    // happens before the advisory lock, so withdrawal can occur while waiting.
    expect(callSql(3)).toMatch(
      /AND EXISTS \(\s*SELECT 1 FROM public\.students live_student[\s\S]*live_student\.deleted_at IS NULL/,
    );
    // The year can roll over while approval waits on the house lock, so the
    // UPDATE itself must still require the allocation's year to be current.
    expect(callSql(3)).toMatch(
      /AND EXISTS \(\s*SELECT 1 FROM public\.academic_years live_year[\s\S]*live_year\.is_current = true/,
    );
    expect(callValues(3)).toEqual(
      expect.arrayContaining(['al1', 'tenant-4', 'active']),
    );
    // Different pending rows for the same house/year share this lock, so two
    // last-slot approvals cannot both count the old occupancy and become active.
    expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
    expect(executeRaw.mock.calls[0][0].values).toContain(
      'boarding-house-capacity:tenant-4:org-1:bh1:ay-1',
    );
    expect(result).toEqual({ id: 'al1', status: 'active' });
  });

  it('transition locks and rechecks the live student after the house lock', async () => {
    queryRaw
      .mockResolvedValueOnce([
        {
          boarding_house_id: 'bh1',
          academic_year_id: 'ay-1',
          student_id: 'stu-1',
        },
      ])
      // Withdrawal committed while approval waited on the house lock.
      .mockResolvedValueOnce([]);

    await expect(
      service.transition('al1', 'tenant-4', 'active'),
    ).rejects.toThrow('Student not found');
    expect(callSql(1)).toContain('deleted_at IS NULL');
    expect(callSql(1)).toContain('FOR UPDATE');
    expect(queryRaw).toHaveBeenCalledTimes(2);
    expect(
      queryRaw.mock.calls.some(([query]) =>
        query.strings
          .join('')
          .includes('UPDATE public.boarding_house_allocations'),
      ),
    ).toBe(false);
  });

  it('transition locks and rechecks current year after the house lock', async () => {
    queryRaw
      .mockResolvedValueOnce([
        {
          boarding_house_id: 'bh1',
          academic_year_id: 'ay-1',
          student_id: 'stu-1',
        },
      ])
      .mockResolvedValueOnce([{ id: 'stu-1' }])
      // Year rollover committed while approval waited on the house lock.
      .mockResolvedValueOnce([]);

    await expect(
      service.transition('al1', 'tenant-4', 'active'),
    ).rejects.toThrow('Academic year changed; retry the request');
    expect(callSql(2)).toContain('is_current = true');
    expect(callSql(2)).toContain('FOR UPDATE');
    expect(queryRaw).toHaveBeenCalledTimes(3);
    expect(
      queryRaw.mock.calls.some(([query]) =>
        query.strings
          .join('')
          .includes('UPDATE public.boarding_house_allocations'),
      ),
    ).toBe(false);
  });

  it('transition throws NotFound when no pending row matches (foreign id / already processed)', async () => {
    queryRaw.mockResolvedValueOnce([]);
    await expect(
      service.transition('missing', 'tenant-4', 'rejected'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('R66: transition throws at-capacity when approval would exceed house capacity', async () => {
    // The capacity-guarded UPDATE matches 0 rows (active count >= capacity)...
    queryRaw
      .mockResolvedValueOnce([
        {
          boarding_house_id: 'bh1',
          academic_year_id: 'ay-1',
          student_id: 'stu-1',
        },
      ])
      .mockResolvedValueOnce([{ id: 'stu-1' }])
      .mockResolvedValueOnce([{ id: 'ay-1' }])
      .mockResolvedValueOnce([])
      // ...but the row IS still pending, so it's an at-capacity rejection, not 404.
      .mockResolvedValueOnce([{ id: 'al1' }]);
    await expect(
      service.transition('al1', 'tenant-4', 'active'),
    ).rejects.toThrow(/capacity/i);
    // The UPDATE now carries the capacity subquery...
    expect(callSql(3)).toContain('boarding_houses');
    // ...scoped to the SAME academic year (R74: cross-year counting permanently
    // filled a house since there is no vacate path).
    expect(callSql(3)).toContain('academic_year_id IS NOT DISTINCT FROM');
    // Withdrawn students' retained rows do not consume current capacity.
    expect(callSql(3)).toMatch(
      /JOIN public\.students[\s\S]*deleted_at IS NULL/,
    );
    // The diagnostic read must not mislabel a withdrawn student's stale
    // pending row as a capacity failure.
    expect(callSql(4)).toMatch(
      /JOIN public\.students[\s\S]*deleted_at IS NULL/,
    );
    expect(callSql(4)).toMatch(
      /JOIN public\.academic_years y[\s\S]*y\.is_current = true/,
    );
  });
});
