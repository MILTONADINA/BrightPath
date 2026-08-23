import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ClinicVisitsService } from './clinic-visits.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateClinicVisitDto,
  VisitStatus,
} from './dto/create-clinic-visit.dto';

const TENANT = 'tenant-1';
const OTHER = 'tenant-2';

/** A realistic DB row (Prisma returns Date for date/time, Decimal for numeric). */
const dbRow = (over: Partial<Record<string, unknown>> = {}) => ({
  id: 'cv-1',
  tenant_id: TENANT,
  student_id: 'stu-1',
  visit_date: new Date('2026-06-04T00:00:00.000Z'),
  visit_time: new Date('1970-01-01T14:30:00.000Z'),
  complaint: 'Headache',
  diagnosis: null,
  treatment: null,
  prescription: null,
  temperature: new Prisma.Decimal('37.5'),
  blood_pressure: null,
  weight: new Prisma.Decimal('42.50'),
  referred_to: null,
  return_to_class: true,
  attended_by: null,
  notes: null,
  status: 'observation',
  created_at: new Date('2026-06-04T10:00:00.000Z'),
  updated_at: new Date('2026-06-04T10:00:00.000Z'),
  ...over,
});

describe('ClinicVisitsService', () => {
  let service: ClinicVisitsService;
  let prisma: {
    clinic_visits: {
      create: jest.Mock;
      count: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      updateMany: jest.Mock;
    };
    students: { findFirst: jest.Mock };
    profiles: { findFirst: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      clinic_visits: {
        create: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        updateMany: jest.fn(),
      },
      // Tenant-membership guard (assertStudentInTenant) — default to a present
      // student so happy-path create/update tests pass; overridden per-test.
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }) },
      // Tenant-membership guard for attended_by (assertProfileInTenant — the FK
      // is to users/profiles, NOT staff) — default present; overridden per-test.
      profiles: { findFirst: jest.fn().mockResolvedValue({ id: 'nurse-1' }) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClinicVisitsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(ClinicVisitsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('serialization (toResponse)', () => {
    it('normalises Decimal→number and Date→YYYY-MM-DD / HH:mm:ss / ISO', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      const res = await service.create(TENANT, {
        student_id: 'stu-1',
        complaint: 'Headache',
        visit_date: '2026-06-04',
      });
      expect(res.temperature).toBe(37.5);
      expect(typeof res.temperature).toBe('number');
      expect(res.weight).toBe(42.5);
      expect(res.visit_date).toBe('2026-06-04');
      expect(res.visit_time).toBe('14:30:00');
      expect(res.created_at).toBe('2026-06-04T10:00:00.000Z');
    });

    it('keeps null Decimals/dates as null (no NaN)', async () => {
      prisma.clinic_visits.create.mockResolvedValue(
        dbRow({ temperature: null, weight: null }),
      );
      const res = await service.create(TENANT, {
        student_id: 'stu-1',
        complaint: 'x',
        visit_date: '2026-06-04',
      });
      expect(res.temperature).toBeNull();
      expect(res.weight).toBeNull();
    });

    it('tolerates null visit_date/visit_time/timestamps without throwing', async () => {
      prisma.clinic_visits.create.mockResolvedValue(
        dbRow({
          visit_date: null,
          visit_time: null,
          created_at: null,
          updated_at: null,
        }),
      );
      const res = await service.create(TENANT, {
        student_id: 'stu-1',
        complaint: 'x',
        visit_date: '2026-06-04',
      });
      expect(res.visit_date).toBeNull();
      expect(res.visit_time).toBeNull();
      expect(res.created_at).toBeNull();
      expect(res.updated_at).toBeNull();
    });
  });

  describe('create', () => {
    it('sets tenant_id and persists the required tenant-local date', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      await service.create(TENANT, {
        student_id: 'stu-1',
        complaint: 'Headache',
        visit_date: '2026-06-04',
      });
      const arg = prisma.clinic_visits.create.mock.calls[0][0].data;
      expect(arg.tenant_id).toBe(TENANT);
      expect(arg.status).toBe('observation');
      expect(arg.return_to_class).toBe(true);
      expect(arg.visit_date).toEqual(new Date('2026-06-04T00:00:00Z'));
      expect(arg.visit_time).toBeUndefined();
    });

    it('rejects a missing visit date before the database write', async () => {
      const missingDate = {
        student_id: 'stu-1',
        complaint: 'Headache',
      } as CreateClinicVisitDto;
      await expect(service.create(TENANT, missingDate)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
    });

    it('parses provided visit_date and visit_time (pads HH:mm)', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      await service.create(TENANT, {
        student_id: 'stu-1',
        complaint: 'x',
        status: VisitStatus.REFERRED,
        visit_date: '2026-06-01',
        visit_time: '09:05',
        return_to_class: false,
        temperature: 38,
      });
      const arg = prisma.clinic_visits.create.mock.calls[0][0].data;
      expect(arg.status).toBe('referred');
      expect(arg.return_to_class).toBe(false);
      expect(arg.temperature).toBe(38);
      expect((arg.visit_date as Date).toISOString()).toBe(
        '2026-06-01T00:00:00.000Z',
      );
      expect((arg.visit_time as Date).toISOString()).toBe(
        '1970-01-01T09:05:00.000Z',
      );
    });

    it('accepts visit_time already carrying seconds', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      await service.create(TENANT, {
        student_id: 'stu-1',
        complaint: 'x',
        visit_date: '2026-06-04',
        visit_time: '23:59:59',
      });
      const arg = prisma.clinic_visits.create.mock.calls[0][0].data;
      expect((arg.visit_time as Date).toISOString()).toBe(
        '1970-01-01T23:59:59.000Z',
      );
    });

    it('throws NotFound and never inserts when the student is foreign/absent', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      await expect(
        service.create(TENANT, {
          student_id: 'foreign-stu',
          complaint: 'x',
          visit_date: '2026-06-04',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-stu', tenant_id: TENANT, deleted_at: null },
        select: { id: true },
      });
      expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
    });

    it('throws NotFound and never inserts when attended_by is a foreign/absent staff', async () => {
      prisma.profiles.findFirst.mockResolvedValue(null);
      await expect(
        service.create(TENANT, {
          student_id: 'stu-1',
          complaint: 'x',
          visit_date: '2026-06-04',
          attended_by: 'foreign-nurse',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-nurse', tenant_id: TENANT },
        select: { id: true },
      });
      expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
    });

    it('does not probe staff when attended_by is omitted', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      await service.create(TENANT, {
        student_id: 'stu-1',
        complaint: 'x',
        visit_date: '2026-06-04',
      });
      expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
    });

    // R100: clients treat attended_by as server-derived and never send it. The
    // offline replay derives it (sync-clinic.runner: `attended_by: userId`);
    // this path stored NULL, so the SAME nurse's visit was attributed offline
    // and anonymous online — the record then vanished from clinician-filtered
    // history (`where.attended_by`) and the two paths disagreed on identical
    // input. The caller is the fallback, never an override.
    it('attributes an online visit to the caller when attended_by is omitted', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      await service.create(
        TENANT,
        {
          student_id: 'stu-1',
          complaint: 'x',
          visit_date: '2026-06-04',
        },
        'nurse-7',
      );
      expect(
        prisma.clinic_visits.create.mock.calls[0][0].data.attended_by,
      ).toBe('nurse-7');
    });

    it('keeps an explicit attended_by over the caller', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      await service.create(
        TENANT,
        {
          student_id: 'stu-1',
          complaint: 'x',
          visit_date: '2026-06-04',
          attended_by: 'nurse-1',
        },
        'admin-9',
      );
      expect(
        prisma.clinic_visits.create.mock.calls[0][0].data.attended_by,
      ).toBe('nurse-1');
    });

    it('still stores null when there is no caller and no attended_by', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      await service.create(TENANT, {
        student_id: 'stu-1',
        complaint: 'x',
        visit_date: '2026-06-04',
      });
      expect(
        prisma.clinic_visits.create.mock.calls[0][0].data.attended_by,
      ).toBeNull();
    });

    // R9-22: the online POST carries a client-minted id for offline idempotency.
    describe('client-supplied id (R9-22 idempotency)', () => {
      const CLIENT_ID = '33333333-3333-4333-8333-333333333333';

      it('stamps the client id on a fresh create when no row exists', async () => {
        prisma.clinic_visits.findFirst.mockResolvedValue(null);
        prisma.clinic_visits.create.mockResolvedValue(dbRow({ id: CLIENT_ID }));
        await service.create(TENANT, {
          id: CLIENT_ID,
          student_id: 'stu-1',
          complaint: 'Headache',
          visit_date: '2026-06-04',
        });
        // existence probe is tenant-scoped so a guessed id can't cross tenants
        expect(prisma.clinic_visits.findFirst).toHaveBeenCalledWith({
          where: { id: CLIENT_ID, tenant_id: TENANT },
        });
        const arg = prisma.clinic_visits.create.mock.calls[0][0].data;
        expect(arg.id).toBe(CLIENT_ID);
        expect(arg.tenant_id).toBe(TENANT);
        expect(prisma.clinic_visits.update).not.toHaveBeenCalled();
      });

      it('returns the stored row untouched when the id already exists', async () => {
        // A PATCH landed between the lost-response POST and the replay: the
        // replay must not reset diagnosis/status back to the create payload.
        prisma.clinic_visits.findFirst.mockResolvedValue(
          dbRow({
            id: CLIENT_ID,
            diagnosis: 'suspected concussion',
            status: 'referred',
            referred_to: 'City Hospital',
            return_to_class: false,
          }),
        );
        const res = await service.create(TENANT, {
          id: CLIENT_ID,
          student_id: 'stu-1',
          complaint: 'Headache',
          visit_date: '2026-06-04',
        });
        expect(prisma.clinic_visits.update).not.toHaveBeenCalled();
        expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
        expect(res.diagnosis).toBe('suspected concussion');
        expect(res.status).toBe('referred');
        expect(res.referred_to).toBe('City Hospital');
        expect(res.return_to_class).toBe(false);
      });

      it('does NOT probe for an existing row when no id is supplied', async () => {
        prisma.clinic_visits.create.mockResolvedValue(dbRow());
        await service.create(TENANT, {
          student_id: 'stu-1',
          complaint: 'Headache',
          visit_date: '2026-06-04',
        });
        expect(prisma.clinic_visits.findFirst).not.toHaveBeenCalled();
        const arg = prisma.clinic_visits.create.mock.calls[0][0].data;
        expect(arg.id).toBeUndefined();
      });
    });
  });

  describe('findAll', () => {
    it('[R101 regression] reports when the newest page caps a larger tenant history', async () => {
      prisma.clinic_visits.findMany.mockResolvedValue([
        ...Array.from({ length: 99 }, (_, index) =>
          dbRow({ id: `newest-${index}`, complaint: `page-one-${index}` }),
        ),
        dbRow({ id: 'page-one-boundary', complaint: 'tagged row 100' }),
      ]);
      prisma.clinic_visits.count.mockResolvedValue(101);

      const result = (await service.findAll(TENANT)) as unknown as {
        data: ReturnType<typeof dbRow>[];
        meta: {
          total: number;
          page: number;
          limit: number;
          hasMore: boolean;
        };
      };

      expect(result.data).toHaveLength(100);
      expect(result.data[99].complaint).toBe('tagged row 100');
      expect(result.meta).toEqual({
        total: 101,
        page: 1,
        limit: 100,
        hasMore: true,
      });
      expect(result.meta.total).toBeGreaterThan(result.meta.limit);
    });

    it('scopes by tenant only when no filters', async () => {
      prisma.clinic_visits.findMany.mockResolvedValue([dbRow()]);
      prisma.clinic_visits.count.mockResolvedValue(1);
      const res = await service.findAll(TENANT);
      const arg = prisma.clinic_visits.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({ tenant_id: TENANT, deleted_at: null });
      expect(arg.skip).toBe(0);
      expect(arg.take).toBe(100);
      expect(res.data).toHaveLength(1);
      expect(res.data[0].complaint).toBe('Headache');
      expect(res.meta).toEqual({
        total: 1,
        page: 1,
        limit: 100,
        hasMore: false,
      });
      expect(prisma.clinic_visits.count).toHaveBeenCalledWith({
        where: { tenant_id: TENANT, deleted_at: null },
      });
    });

    it('applies real skip/take and stable ordering on a later page', async () => {
      prisma.clinic_visits.findMany.mockResolvedValue([
        dbRow({ id: 'page-two-tag', complaint: 'beyond page one' }),
      ]);
      prisma.clinic_visits.count.mockResolvedValue(101);

      const res = await service.findAll(TENANT, { page: 2, limit: 100 });
      const arg = prisma.clinic_visits.findMany.mock.calls[0][0];

      expect(arg.where).toEqual({ tenant_id: TENANT, deleted_at: null });
      expect(arg.skip).toBe(100);
      expect(arg.take).toBe(100);
      expect(arg.orderBy).toEqual([
        { visit_date: 'desc' },
        { visit_time: 'desc' },
        { id: 'desc' },
      ]);
      expect(res.data).toHaveLength(1);
      expect(res.data[0].complaint).toBe('beyond page one');
      expect(res.meta).toEqual({
        total: 101,
        page: 2,
        limit: 100,
        hasMore: false,
      });
    });

    it('applies studentId, attendedBy and date-range filters', async () => {
      prisma.clinic_visits.findMany.mockResolvedValue([]);
      await service.findAll(TENANT, {
        studentId: 'stu-9',
        attendedBy: 'nurse-1',
        startDate: '2026-06-01',
        endDate: '2026-06-30',
      });
      const where = prisma.clinic_visits.findMany.mock.calls[0][0].where;
      expect(where.tenant_id).toBe(TENANT);
      expect(where.student_id).toBe('stu-9');
      expect(where.attended_by).toBe('nurse-1');
      expect((where.visit_date.gte as Date).toISOString()).toBe(
        '2026-06-01T00:00:00.000Z',
      );
      expect((where.visit_date.lte as Date).toISOString()).toBe(
        '2026-06-30T00:00:00.000Z',
      );
    });

    it('supports a start-date-only range', async () => {
      prisma.clinic_visits.findMany.mockResolvedValue([]);
      await service.findAll(TENANT, { startDate: '2026-06-01' });
      const where = prisma.clinic_visits.findMany.mock.calls[0][0].where;
      expect(where.visit_date.gte).toBeDefined();
      expect(where.visit_date.lte).toBeUndefined();
    });
  });

  describe('findByStudent', () => {
    it('scopes by tenant and student', async () => {
      prisma.clinic_visits.findMany.mockResolvedValue([dbRow()]);
      prisma.clinic_visits.count.mockResolvedValue(1);
      const res = await service.findByStudent(TENANT, 'stu-1', {
        page: 2,
        limit: 25,
      });
      expect(prisma.clinic_visits.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: TENANT,
        student_id: 'stu-1',
        deleted_at: null,
      });
      expect(prisma.clinic_visits.findMany.mock.calls[0][0].skip).toBe(25);
      expect(prisma.clinic_visits.findMany.mock.calls[0][0].take).toBe(25);
      expect(prisma.clinic_visits.count).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          student_id: 'stu-1',
          deleted_at: null,
        },
      });
      expect(res.data).toHaveLength(1);
      expect(res.data[0].id).toBe('cv-1');
    });
  });

  describe('update', () => {
    it('throws NotFound when the visit is not in the caller tenant', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue(null);
      await expect(
        service.update(OTHER, 'cv-1', { status: VisitStatus.DISCHARGED }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.clinic_visits.update).not.toHaveBeenCalled();
    });

    it('updates without touching visit_date/time when not provided', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({ id: 'cv-1' });
      prisma.clinic_visits.update.mockResolvedValue(
        dbRow({ status: 'discharged' }),
      );
      await service.update(TENANT, 'cv-1', { status: VisitStatus.DISCHARGED });
      const data = prisma.clinic_visits.update.mock.calls[0][0].data;
      expect(data.status).toBe('discharged');
      expect(data.visit_date).toBeUndefined();
      expect(data.visit_time).toBeUndefined();
    });

    it('throws NotFound and never updates when reassigning to a foreign student', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({ id: 'cv-1' });
      prisma.students.findFirst.mockResolvedValue(null);
      await expect(
        service.update(TENANT, 'cv-1', { student_id: 'foreign-stu' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-stu', tenant_id: TENANT, deleted_at: null },
        select: { id: true },
      });
      expect(prisma.clinic_visits.update).not.toHaveBeenCalled();
    });

    it('throws NotFound and never updates when reassigning to a foreign clinician', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({ id: 'cv-1' });
      prisma.profiles.findFirst.mockResolvedValue(null);
      await expect(
        service.update(TENANT, 'cv-1', { attended_by: 'foreign-nurse' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.profiles.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-nurse', tenant_id: TENANT },
        select: { id: true },
      });
      expect(prisma.clinic_visits.update).not.toHaveBeenCalled();
    });

    it('skips the staff-membership check when attended_by is not patched', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({ id: 'cv-1' });
      prisma.clinic_visits.update.mockResolvedValue(
        dbRow({ status: 'discharged' }),
      );
      await service.update(TENANT, 'cv-1', { status: VisitStatus.DISCHARGED });
      expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
    });

    it('verifies tenant membership before reassigning student_id', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({ id: 'cv-1' });
      prisma.students.findFirst.mockResolvedValue({ id: 'stu-2' });
      prisma.clinic_visits.update.mockResolvedValue(
        dbRow({ student_id: 'stu-2' }),
      );
      await service.update(TENANT, 'cv-1', { student_id: 'stu-2' });
      expect(prisma.students.findFirst).toHaveBeenCalledTimes(1);
      const data = prisma.clinic_visits.update.mock.calls[0][0].data;
      expect(data.student_id).toBe('stu-2');
    });

    it('skips the student-membership check when student_id is not patched', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({ id: 'cv-1' });
      prisma.clinic_visits.update.mockResolvedValue(
        dbRow({ status: 'discharged' }),
      );
      await service.update(TENANT, 'cv-1', { status: VisitStatus.DISCHARGED });
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('assigns only provided fields + visit_date/time', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({ id: 'cv-1' });
      prisma.clinic_visits.update.mockResolvedValue(
        dbRow({ status: 'referred', referred_to: 'City Hospital' }),
      );
      const res = await service.update(TENANT, 'cv-1', {
        status: VisitStatus.REFERRED,
        referred_to: 'City Hospital',
        visit_date: '2026-06-02',
        visit_time: '08:00',
      });
      const data = prisma.clinic_visits.update.mock.calls[0][0].data;
      expect(data.status).toBe('referred');
      expect(data.referred_to).toBe('City Hospital');
      expect((data.visit_date as Date).toISOString()).toBe(
        '2026-06-02T00:00:00.000Z',
      );
      expect((data.visit_time as Date).toISOString()).toBe(
        '1970-01-01T08:00:00.000Z',
      );
      expect(data.complaint).toBeUndefined();
      expect(res.status).toBe('referred');
    });
  });

  describe('remove', () => {
    it('throws NotFound when absent', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue(null);
      await expect(service.remove(TENANT, 'cv-x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('soft-deletes (BDB-5) when present and scoped — never hard delete', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({ id: 'cv-1' });
      prisma.clinic_visits.updateMany.mockResolvedValue({ count: 1 });
      const res = await service.remove(TENANT, 'cv-1');
      expect(prisma.clinic_visits.delete).not.toHaveBeenCalled();
      expect(prisma.clinic_visits.updateMany).toHaveBeenCalledWith({
        where: { id: 'cv-1', tenant_id: TENANT, deleted_at: null },
        data: { deleted_at: expect.any(Date) },
      });
      expect(res).toEqual({ success: true });
    });

    it('findAll/findByStudent/ensureExists exclude soft-deleted (deleted_at: null)', async () => {
      prisma.clinic_visits.findMany.mockResolvedValue([]);
      await service.findAll(TENANT, {});
      expect(prisma.clinic_visits.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ deleted_at: null }),
        }),
      );
    });
  });

  describe('getStatistics', () => {
    it('aggregates totals, byComplaint and referrals', async () => {
      prisma.clinic_visits.findMany.mockResolvedValue([
        { complaint: 'Headache', status: 'observation', referred_to: null },
        { complaint: 'Headache', status: 'discharged', referred_to: null },
        { complaint: 'Fever', status: 'referred', referred_to: null },
        { complaint: '  ', status: 'admitted', referred_to: 'Clinic A' },
      ]);
      const res = await service.getStatistics(TENANT);
      expect(res.totalVisits).toBe(4);
      expect(res.byComplaint).toEqual({
        Headache: 2,
        Fever: 1,
        Unspecified: 1,
      });
      expect(res.referrals).toBe(2); // one status=referred, one with referred_to
    });

    it('applies the date range to the stats query', async () => {
      prisma.clinic_visits.findMany.mockResolvedValue([]);
      await service.getStatistics(TENANT, undefined, '2026-06-30');
      const where = prisma.clinic_visits.findMany.mock.calls[0][0].where;
      expect(where.tenant_id).toBe(TENANT);
      expect(where.visit_date.lte).toBeDefined();
      expect(where.visit_date.gte).toBeUndefined();
    });
  });
});
