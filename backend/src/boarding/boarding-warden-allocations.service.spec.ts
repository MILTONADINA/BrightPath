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
  const mockPrisma = { $queryRaw: queryRaw };

  beforeEach(async () => {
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
  });

  it('create tenant-guards the student then the house then inserts a pending row', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'stu-1' }]) // student guard
      .mockResolvedValueOnce([{ id: 'bh1' }]) // house guard
      .mockResolvedValueOnce([{ id: 'al1', status: 'pending' }]); // insert
    const result = await service.create('tenant-4', {
      studentId: 'stu-1',
      boardingHouseId: 'bh1',
      roomNumber: 'R101',
      academicYearId: 'ay-1',
    });
    expect(queryRaw).toHaveBeenCalledTimes(3);
    // student guard scopes to caller tenant
    expect(callValues(0)).toEqual(
      expect.arrayContaining(['stu-1', 'tenant-4']),
    );
    // house guard scopes to caller tenant
    expect(callValues(1)).toEqual(expect.arrayContaining(['bh1', 'tenant-4']));
    // insert stamps the JWT tenant + validated ids, status 'pending'
    expect(callSql(2)).toContain(
      'INSERT INTO public.boarding_house_allocations',
    );
    const insertValues = callValues(2);
    expect(insertValues).toEqual(
      expect.arrayContaining(['tenant-4', 'stu-1', 'bh1', 'R101', 'ay-1']),
    );
    expect(result).toEqual({ id: 'al1', status: 'pending' });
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

  it('create binds nulls for optional room/year when omitted', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'stu-1' }])
      .mockResolvedValueOnce([{ id: 'bh1' }])
      .mockResolvedValueOnce([{ id: 'al2' }]);
    await service.create('tenant-4', {
      studentId: 'stu-1',
      boardingHouseId: 'bh1',
    });
    const insertValues = callValues(2);
    expect(insertValues).toContain(null);
  });

  it('R74: create dedups an already-allocated student for the same year (INSERT…WHERE NOT EXISTS → 0 rows → BadRequest)', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: 'stu-1' }]) // student ok
      .mockResolvedValueOnce([{ id: 'bh1' }]) // house ok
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
    expect(callSql(2)).toContain('WHERE NOT EXISTS');
    expect(callSql(2)).toContain('academic_year_id IS NOT DISTINCT FROM');
  });

  it('transition compare-and-sets pending -> active scoped by tenant', async () => {
    queryRaw.mockResolvedValueOnce([{ id: 'al1', status: 'active' }]);
    const result = await service.transition('al1', 'tenant-4', 'active');
    expect(callSql(0)).toContain('UPDATE public.boarding_house_allocations');
    expect(callSql(0)).toContain("status = 'pending'");
    expect(callValues(0)).toEqual(
      expect.arrayContaining(['al1', 'tenant-4', 'active']),
    );
    expect(result).toEqual({ id: 'al1', status: 'active' });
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
      .mockResolvedValueOnce([])
      // ...but the row IS still pending, so it's an at-capacity rejection, not 404.
      .mockResolvedValueOnce([{ id: 'al1' }]);
    await expect(
      service.transition('al1', 'tenant-4', 'active'),
    ).rejects.toThrow(/capacity/i);
    // The UPDATE now carries the capacity subquery...
    expect(callSql(0)).toContain('boarding_houses');
    // ...scoped to the SAME academic year (R74: cross-year counting permanently
    // filled a house since there is no vacate path).
    expect(callSql(0)).toContain('academic_year_id IS NOT DISTINCT FROM');
  });
});
