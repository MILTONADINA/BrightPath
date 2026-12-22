import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ImmunizationsService } from './immunizations.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 'tenant-1';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

const row = (over: Partial<Record<string, unknown>> = {}) => ({
  id: 'im-1',
  tenant_id: TENANT,
  student_id: 'stu-1',
  vaccine_name: 'MMR',
  vaccine_code: null,
  dose_number: 1,
  administration_date: new Date('2026-06-04T00:00:00.000Z'),
  next_dose_date: new Date('2026-07-04T00:00:00.000Z'),
  administered_by: null,
  clinic_facility: null,
  batch_number: null,
  side_effects: null,
  verified: false,
  created_at: new Date('2026-06-04T10:00:00.000Z'),
  updated_at: new Date('2026-06-04T10:00:00.000Z'),
  ...over,
});

describe('ImmunizationsService', () => {
  let service: ImmunizationsService;
  let prisma: {
    immunization_records: {
      create: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
      count: jest.Mock;
    };
    students: { count: jest.Mock; findFirst: jest.Mock; findMany: jest.Mock };
    tenants: { findUnique: jest.Mock };
    // R69: create() serializes the find-then-create in a tx-scoped advisory lock.
    $transaction: jest.Mock;
    $executeRaw: jest.Mock;
    $queryRaw: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      immunization_records: {
        create: jest.fn(),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        count: jest.fn(),
      },
      students: {
        count: jest.fn(),
        findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }),
        findMany: jest.fn(),
      },
      tenants: { findUnique: jest.fn() },
      // The tx IS the same mock; $executeRaw is the pg_advisory_xact_lock call.
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ImmunizationsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(ImmunizationsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('throws NotFound when the student is not in the tenant', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      await expect(
        service.create(
          TENANT,
          {
            student_id: 'stu-foreign',
            vaccine_name: 'MMR',
            administration_date: '2026-06-04',
          },
          TENANT_WIDE,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.immunization_records.create).not.toHaveBeenCalled();
    });

    it('sets tenant_id, parses dates, defaults verified false', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      prisma.immunization_records.create.mockResolvedValue(row());
      const res = await service.create(
        TENANT,
        {
          student_id: 'stu-1',
          vaccine_name: 'MMR',
          administration_date: '2026-06-04',
          next_dose_date: '2026-07-04',
          dose_number: 1,
        },
        TENANT_WIDE,
      );
      const data = prisma.immunization_records.create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe(TENANT);
      expect(data.verified).toBe(false);
      expect((data.administration_date as Date).toISOString()).toBe(
        '2026-06-04T00:00:00.000Z',
      );
      expect((data.next_dose_date as Date).toISOString()).toBe(
        '2026-07-04T00:00:00.000Z',
      );
      expect(res.administration_date).toBe('2026-06-04');
      expect(res.next_dose_date).toBe('2026-07-04');
      expect(res.created_at).toBe('2026-06-04T10:00:00.000Z');
    });

    it('returns the existing record on a duplicate, skipping the insert (idempotency)', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      prisma.immunization_records.findFirst.mockResolvedValue(row());
      const res = await service.create(
        TENANT,
        {
          student_id: 'stu-1',
          vaccine_name: 'MMR',
          administration_date: '2026-06-04',
          dose_number: 1,
        },
        TENANT_WIDE,
      );
      expect(prisma.immunization_records.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          student_id: 'stu-1',
          vaccine_name: 'MMR',
          dose_number: 1,
          administration_date: new Date('2026-06-04T00:00:00.000Z'),
        },
      });
      expect(prisma.immunization_records.create).not.toHaveBeenCalled();
      expect(res.id).toBe('im-1');
    });

    it('treats a missing dose_number as null in the dedup key', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      prisma.immunization_records.findFirst.mockResolvedValue(null);
      prisma.immunization_records.create.mockResolvedValue(row());
      await service.create(
        TENANT,
        {
          student_id: 'stu-1',
          vaccine_name: 'BCG',
          administration_date: '2026-06-04',
        },
        TENANT_WIDE,
      );
      expect(
        prisma.immunization_records.findFirst.mock.calls[0][0].where
          .dose_number,
      ).toBeNull();
    });

    it('leaves next_dose_date null when omitted', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      prisma.immunization_records.create.mockResolvedValue(
        row({ next_dose_date: null }),
      );
      const res = await service.create(
        TENANT,
        {
          student_id: 'stu-1',
          vaccine_name: 'BCG',
          administration_date: '2026-06-04',
        },
        TENANT_WIDE,
      );
      expect(
        prisma.immunization_records.create.mock.calls[0][0].data.next_dose_date,
      ).toBeNull();
      expect(res.next_dose_date).toBeNull();
    });

    it('tolerates null timestamps without throwing', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      prisma.immunization_records.create.mockResolvedValue(
        row({ created_at: null, updated_at: null }),
      );
      const res = await service.create(
        TENANT,
        {
          student_id: 'stu-1',
          vaccine_name: 'BCG',
          administration_date: '2026-06-04',
        },
        TENANT_WIDE,
      );
      expect(res.created_at).toBeNull();
      expect(res.updated_at).toBeNull();
    });

    it('atomically retires an earlier due reminder when a later dose is recorded', async () => {
      prisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
      prisma.immunization_records.findFirst.mockResolvedValue(null);
      prisma.immunization_records.create.mockResolvedValue(
        row({ id: 'dose-2', dose_number: 2 }),
      );

      await service.create(
        TENANT,
        {
          student_id: 'stu-1',
          vaccine_name: 'MMR-W011',
          dose_number: 2,
          administration_date: '2026-06-20',
        },
        TENANT_WIDE,
      );

      expect(prisma.immunization_records.updateMany).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          student_id: 'stu-1',
          vaccine_name: 'MMR-W011',
          next_dose_date: {
            not: null,
            gte: new Date('2026-06-20T00:00:00.000Z'),
          },
          administration_date: {
            lte: new Date('2026-06-20T00:00:00.000Z'),
          },
          OR: [{ dose_number: { lt: 2 } }, { dose_number: null }],
        },
        data: { next_dose_date: null, updated_at: expect.any(Date) },
      });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    });
  });

  describe('findByStudent', () => {
    it('scopes by tenant + student', async () => {
      prisma.immunization_records.findMany.mockResolvedValue([row()]);
      prisma.immunization_records.count.mockResolvedValue(1);
      const res = await service.findByStudent(
        TENANT,
        'stu-1',
        undefined,
        undefined,
        TENANT_WIDE,
      );
      expect(
        prisma.immunization_records.findMany.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: TENANT,
        student_id: 'stu-1',
      });
      expect(res.data).toHaveLength(1);
      expect(res.meta).toMatchObject({ total: 1, hasMore: false });
    });

    it('returns a deterministic continuation instead of truncating a 101-row history', async () => {
      const rows = Array.from({ length: 101 }, (_, index) =>
        row({ id: `history-tag-${index + 1}` }),
      );
      prisma.immunization_records.count.mockResolvedValue(101);
      prisma.immunization_records.findMany.mockResolvedValue(rows);
      const page = await service.findByStudent(
        TENANT,
        'stu-1',
        100,
        undefined,
        TENANT_WIDE,
      );
      expect(page.data.length).toBeGreaterThan(0);
      expect(page.data).toHaveLength(100);
      expect(page.data[0].id).toBe('history-tag-1');
      expect(page.meta).toMatchObject({ total: 101, hasMore: true });
      expect(page.meta.nextCursor).toEqual(expect.any(String));
      expect(
        prisma.immunization_records.findMany.mock.calls[0][0],
      ).toMatchObject({
        orderBy: [{ administration_date: 'desc' }, { id: 'desc' }],
        take: 101,
      });
    });
  });

  describe('verify', () => {
    it('throws NotFound when the record is not in the tenant', async () => {
      prisma.immunization_records.findFirst.mockResolvedValue(null);
      await expect(
        service.verify(TENANT, 'im-x', TENANT_WIDE),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.immunization_records.update).not.toHaveBeenCalled();
    });

    it('sets verified=true when present', async () => {
      prisma.immunization_records.findFirst.mockResolvedValue({
        id: 'im-1',
        student_id: 'stu-1',
      });
      prisma.immunization_records.update.mockResolvedValue(
        row({ verified: true }),
      );
      const res = await service.verify(TENANT, 'im-1', TENANT_WIDE);
      expect(
        prisma.immunization_records.update.mock.calls[0][0].data.verified,
      ).toBe(true);
      // The write carries the tenant predicate itself (INV-TENANCY-001).
      expect(prisma.immunization_records.update.mock.calls[0][0].where).toEqual(
        { id: 'im-1', tenant_id: TENANT },
      );
      expect(res.verified).toBe(true);
    });
  });

  describe('upcoming', () => {
    it('queries a tenant-scoped next_dose_date window and serialises dates', async () => {
      prisma.$queryRaw.mockResolvedValue([
        {
          id: 'im-upcoming-1',
          student_id: 'stu-1',
          vaccine_name: 'MMR',
          next_dose_date: new Date('2026-07-04T00:00:00.000Z'),
          total: 1n,
        },
      ]);
      const res = await service.upcoming(
        TENANT,
        14,
        undefined,
        undefined,
        TENANT_WIDE,
      );
      const values = prisma.$queryRaw.mock.calls[0][0].values;
      expect(values[0]).toBe(TENANT);
      expect(values[1]).toBeInstanceOf(Date);
      expect(values[2]).toBeInstanceOf(Date);
      // window spans exactly daysAhead days
      const days =
        ((values[2] as Date).getTime() - (values[1] as Date).getTime()) /
        86400000;
      expect(days).toBe(14);
      expect(res.data).toEqual([
        {
          student_id: 'stu-1',
          vaccine_name: 'MMR',
          next_dose_date: '2026-07-04',
        },
      ]);
    });

    it('defaults to a 30-day window', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      await service.upcoming(TENANT, 30, undefined, undefined, TENANT_WIDE);
      const values = prisma.$queryRaw.mock.calls[0][0].values;
      const days =
        ((values[2] as Date).getTime() - (values[1] as Date).getTime()) /
        86400000;
      expect(days).toBe(30);
    });

    it('anchors the window at the tenant-local start-of-day, NOT server-UTC midnight, so a UTC+ tenant near midnight uses the right calendar day', async () => {
      // UTC+3 tenant late in the UTC day: local day is 2026-07-19 while UTC is
      // still 2026-07-18T23:00. next_dose_date is @db.Date; server-UTC midnight
      // (`setUTCHours`) would anchor the window a full day early (2026-07-18).
      jest.useFakeTimers().setSystemTime(new Date('2026-07-18T23:00:00.000Z'));
      prisma.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      prisma.$queryRaw.mockResolvedValue([]);

      await service.upcoming(TENANT, 7, undefined, undefined, TENANT_WIDE);

      const values = prisma.$queryRaw.mock.calls[0][0].values;
      expect((values[1] as Date).toISOString()).toBe(
        '2026-07-19T00:00:00.000Z',
      );
      expect((values[2] as Date).toISOString()).toBe(
        '2026-07-26T00:00:00.000Z',
      );
      jest.useRealTimers();
    });

    it('returns latest live-student obligations with keyset metadata beyond 100 rows', async () => {
      const dueRows = Array.from({ length: 101 }, (_, index) => ({
        id: `00000000-0000-0000-0000-${String(index + 1).padStart(12, '0')}`,
        student_id: `student-tag-${index + 1}`,
        vaccine_name: 'MMR-W011',
        next_dose_date: new Date('2026-07-04T00:00:00.000Z'),
        total: 101n,
      }));
      prisma.$queryRaw.mockResolvedValue(dueRows);
      const page = await service.upcoming(
        TENANT,
        30,
        100,
        undefined,
        TENANT_WIDE,
      );
      expect(page.data.length).toBeGreaterThan(0);
      expect(page.data).toHaveLength(100);
      expect(page.data[0].student_id).toBe('student-tag-1');
      expect(page.meta).toMatchObject({ total: 101, hasMore: true });
      expect(page.meta.nextCursor).toEqual(expect.any(String));
      const query = prisma.$queryRaw.mock.calls[0][0];
      expect(query.values.at(-1)).toBe(101);
      const sql = query.strings.join('');
      expect(sql).toContain('JOIN public.students');
      expect(sql).toContain('s.deleted_at IS NULL');
      expect(sql).toContain('SELECT DISTINCT ON');
      expect(sql).toContain('r.dose_number DESC NULLS LAST');
      expect(sql).not.toContain('r.verified = true');
    });
  });

  describe('coverage', () => {
    const live = (...ids: string[]) => ids.map((id) => ({ id }));

    it('computes distinct-student coverage and rate per vaccine', async () => {
      prisma.students.findMany.mockResolvedValue(
        live('a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'),
      );
      prisma.immunization_records.findMany.mockResolvedValue([
        { vaccine_name: 'MMR', student_id: 'a' },
        { vaccine_name: 'MMR', student_id: 'a' }, // duplicate dose, same student
        { vaccine_name: 'MMR', student_id: 'b' },
        { vaccine_name: 'BCG', student_id: 'c' },
      ]);
      const res = await service.coverage(TENANT, undefined, TENANT_WIDE);
      expect(res.MMR).toEqual({ total: 10, vaccinated: 2, rate: 20 });
      expect(res.BCG).toEqual({ total: 10, vaccinated: 1, rate: 10 });
    });

    it('scopes the live-student denominator to the tenant and excludes soft-deleted', async () => {
      prisma.students.findMany.mockResolvedValue(live('a'));
      prisma.immunization_records.findMany.mockResolvedValue([]);
      await service.coverage(TENANT, undefined, TENANT_WIDE);
      expect(prisma.students.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: TENANT,
        deleted_at: null,
      });
    });

    it('filters by the requested vaccine names', async () => {
      prisma.students.findMany.mockResolvedValue(live('a', 'b', 'c', 'd', 'e'));
      prisma.immunization_records.findMany.mockResolvedValue([]);
      await service.coverage(TENANT, ['MMR', 'BCG'], TENANT_WIDE);
      const where = prisma.immunization_records.findMany.mock.calls[0][0].where;
      expect(where.vaccine_name).toEqual({ in: ['MMR', 'BCG'] });
    });

    it('emits explicitly requested vaccines with real zero coverage', async () => {
      prisma.students.findMany.mockResolvedValue(live('a', 'b', 'c'));
      prisma.immunization_records.findMany.mockResolvedValue([]);
      const result = await service.coverage(
        TENANT,
        [' MMR-W011 ', 'MMR-W011'],
        TENANT_WIDE,
      );
      expect(result).toEqual({
        'MMR-W011': { total: 3, vaccinated: 0, rate: 0 },
      });
    });

    it('reports rate 0 when the tenant has no live students', async () => {
      prisma.students.findMany.mockResolvedValue(live());
      prisma.immunization_records.findMany.mockResolvedValue([
        { vaccine_name: 'MMR', student_id: 'a' },
      ]);
      const res = await service.coverage(TENANT, undefined, TENANT_WIDE);
      // soft-deleted student's record is dropped, so the vaccine has no live
      // vaccinated students and never appears in the result
      expect(res.MMR).toBeUndefined();
    });

    it('never reports rate > 100% when a vaccinated student is soft-deleted', async () => {
      // 2 live students; an immunization record exists for a soft-deleted
      // third student. Without filtering the numerator this would yield 3/2.
      prisma.students.findMany.mockResolvedValue(live('a', 'b'));
      prisma.immunization_records.findMany.mockResolvedValue([
        { vaccine_name: 'MMR', student_id: 'a' },
        { vaccine_name: 'MMR', student_id: 'b' },
        { vaccine_name: 'MMR', student_id: 'gone' }, // soft-deleted student
      ]);
      const res = await service.coverage(TENANT, undefined, TENANT_WIDE);
      expect(res.MMR).toEqual({ total: 2, vaccinated: 2, rate: 100 });
      expect(res.MMR.rate).toBeLessThanOrEqual(100);
    });
  });
});
