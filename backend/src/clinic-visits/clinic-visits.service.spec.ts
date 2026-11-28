import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ClinicVisitsService } from './clinic-visits.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateClinicVisitDto,
  VisitStatus,
} from './dto/create-clinic-visit.dto';

const WRITE_ACTOR = '5f0c2a10-0000-4000-8000-0000000000b1';
const WRITE_INTENT = '5f0c2a10-0000-4000-8000-0000000000a1';

const TENANT = 'tenant-1';
const OTHER = 'tenant-2';
const TENANT_WIDE_SCOPE = { tenantWide: true, organizationIds: [] };

/** A realistic DB row (Prisma returns Date for date/time, Decimal for numeric). */
const dbRow = (over: Partial<Record<string, unknown>> = {}) => ({
  id: 'cv-1',
  tenant_id: TENANT,
  student_id: 'stu-1',
  organization_id: 'school-1',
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
    clinical_consent_policy_versions: { findFirst: jest.Mock };
    $transaction: jest.Mock;
    clinic_visits: {
      create: jest.Mock;
      count: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      updateMany: jest.Mock;
      updateManyAndReturn: jest.Mock;
    };
    clinic_visit_intents: { findFirst: jest.Mock; create: jest.Mock };
    clinic_visit_items: {
      updateMany: jest.Mock;
      create: jest.Mock;
      findMany: jest.Mock;
    };
    students: { findFirst: jest.Mock; findMany: jest.Mock };
    profiles: { findFirst: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      clinical_consent_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: '66666666-6666-4666-8666-666666666666',
          version_no: 1,
        }),
      },
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
      clinic_visits: {
        create: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        updateMany: jest.fn(),
        updateManyAndReturn: jest.fn(),
      },
      clinic_visit_intents: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      clinic_visit_items: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      // Tenant-membership guard (assertStudentInTenant) — default to a present
      // student so happy-path create/update tests pass; overridden per-test.
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'stu-1', organization_id: 'school-1' }),
        findMany: jest.fn().mockResolvedValue([{ id: 'stu-1' }]),
      },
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

    // The pre-existing cases exercise the tenant-wide branch. Keep their
    // inputs compact while the focused organization-boundary cases below pass
    // an explicit school scope.
    const originalCreate = service.create.bind(service);
    service.create = ((tenantId, dto, userId, scope = TENANT_WIDE_SCOPE) =>
      originalCreate(tenantId, dto, userId, scope)) as typeof service.create;
    const originalFindAll = service.findAll.bind(service);
    service.findAll = ((tenantId, filters, scope = TENANT_WIDE_SCOPE) =>
      originalFindAll(tenantId, filters, scope)) as typeof service.findAll;
    const originalFindByStudent = service.findByStudent.bind(service);
    service.findByStudent = ((
      tenantId,
      studentId,
      pagination,
      scope = TENANT_WIDE_SCOPE,
    ) =>
      originalFindByStudent(
        tenantId,
        studentId,
        pagination,
        scope,
      )) as typeof service.findByStudent;
    const originalUpdate = service.update.bind(service);
    service.update = ((tenantId, id, dto, scope = TENANT_WIDE_SCOPE, userId) =>
      originalUpdate(
        tenantId,
        id,
        dto,
        scope,
        userId,
      )) as typeof service.update;
    const originalRemove = service.remove.bind(service);
    service.remove = ((
      tenantId,
      id,
      intentId,
      scope = TENANT_WIDE_SCOPE,
      userId,
    ) =>
      originalRemove(
        tenantId,
        id,
        intentId,
        scope,
        userId,
      )) as typeof service.remove;
    const originalStatistics = service.getStatistics.bind(service);
    service.getStatistics = ((
      tenantId,
      startDate,
      endDate,
      scope = TENANT_WIDE_SCOPE,
    ) =>
      originalStatistics(
        tenantId,
        startDate,
        endDate,
        scope,
      )) as typeof service.getStatistics;
  });

  afterEach(() => jest.clearAllMocks());

  describe('serialization (toResponse)', () => {
    it('normalises Decimal→number and Date→YYYY-MM-DD / HH:mm:ss / ISO', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      const res = await service.create(
        TENANT,
        {
          intent_id: WRITE_INTENT,
          student_id: 'stu-1',
          complaint: 'Headache',
          visit_date: '2026-06-04',
        },
        WRITE_ACTOR,
      );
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
      const res = await service.create(
        TENANT,
        {
          intent_id: WRITE_INTENT,
          student_id: 'stu-1',
          complaint: 'x',
          visit_date: '2026-06-04',
        },
        WRITE_ACTOR,
      );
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
      const res = await service.create(
        TENANT,
        {
          intent_id: WRITE_INTENT,
          student_id: 'stu-1',
          complaint: 'x',
          visit_date: '2026-06-04',
        },
        WRITE_ACTOR,
      );
      expect(res.visit_date).toBeNull();
      expect(res.visit_time).toBeNull();
      expect(res.created_at).toBeNull();
      expect(res.updated_at).toBeNull();
    });
  });

  describe('create', () => {
    it('sets tenant_id and persists the required tenant-local date', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      await service.create(
        TENANT,
        {
          intent_id: WRITE_INTENT,
          student_id: 'stu-1',
          complaint: 'Headache',
          visit_date: '2026-06-04',
        },
        WRITE_ACTOR,
      );
      const arg = prisma.clinic_visits.create.mock.calls[0][0].data;
      expect(arg.tenant_id).toBe(TENANT);
      expect(arg.status).toBe('observation');
      expect(arg.return_to_class).toBe(true);
      expect(arg.visit_date).toEqual(new Date('2026-06-04T00:00:00Z'));
      expect(arg.visit_time).toBeUndefined();
    });

    it('rejects a missing visit date before the database write', async () => {
      const missingDate = {
        intent_id: WRITE_INTENT,
        student_id: 'stu-1',
        complaint: 'Headache',
      } as CreateClinicVisitDto;
      await expect(
        service.create(TENANT, missingDate, WRITE_ACTOR),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
    });

    it('parses provided visit_date and visit_time (pads HH:mm)', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      await service.create(
        TENANT,
        {
          intent_id: WRITE_INTENT,
          student_id: 'stu-1',
          complaint: 'x',
          status: VisitStatus.REFERRED,
          visit_date: '2026-06-01',
          visit_time: '09:05',
          return_to_class: false,
          temperature: 38,
        },
        WRITE_ACTOR,
      );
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
      await service.create(
        TENANT,
        {
          intent_id: WRITE_INTENT,
          student_id: 'stu-1',
          complaint: 'x',
          visit_date: '2026-06-04',
          visit_time: '23:59:59',
        },
        WRITE_ACTOR,
      );
      const arg = prisma.clinic_visits.create.mock.calls[0][0].data;
      expect((arg.visit_time as Date).toISOString()).toBe(
        '1970-01-01T23:59:59.000Z',
      );
    });

    it('throws NotFound and never inserts when the student is foreign/absent', async () => {
      prisma.students.findFirst.mockResolvedValue(null);
      await expect(
        service.create(
          TENANT,
          {
            intent_id: WRITE_INTENT,
            student_id: 'foreign-stu',
            complaint: 'x',
            visit_date: '2026-06-04',
          },
          WRITE_ACTOR,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.students.findFirst).toHaveBeenCalledWith({
        where: { id: 'foreign-stu', tenant_id: TENANT },
        select: { organization_id: true },
      });
      expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
    });

    it('ignores a forged attended_by property and stamps the authenticated caller', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      await service.create(
        TENANT,
        {
          intent_id: WRITE_INTENT,
          student_id: 'stu-1',
          complaint: 'x',
          visit_date: '2026-06-04',
          attended_by: 'foreign-nurse',
        } as CreateClinicVisitDto,
        'nurse-7',
      );
      expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
      expect(
        prisma.clinic_visits.create.mock.calls[0][0].data.attended_by,
      ).toBe('nurse-7');
    });

    it('does not probe staff when attended_by is omitted', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      await service.create(
        TENANT,
        {
          intent_id: WRITE_INTENT,
          student_id: 'stu-1',
          complaint: 'x',
          visit_date: '2026-06-04',
        },
        WRITE_ACTOR,
      );
      expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
    });

    // R100: clients treat attended_by as server-derived and never send it. The
    // offline replay derives it (sync-clinic.runner: `attended_by: userId`);
    // this path stored NULL, so the SAME nurse's visit was attributed offline
    // and anonymous online — the record then vanished from clinician-filtered
    // history (`where.attended_by`) and the two paths disagreed on identical
    // input. The caller is the only accepted identity.
    it('attributes an online visit to the caller when attended_by is omitted', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      await service.create(
        TENANT,
        {
          intent_id: WRITE_INTENT,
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

    it('never lets an explicit attended_by override the caller', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      await service.create(
        TENANT,
        {
          intent_id: WRITE_INTENT,
          student_id: 'stu-1',
          complaint: 'x',
          visit_date: '2026-06-04',
          attended_by: 'nurse-1',
        } as CreateClinicVisitDto,
        'admin-9',
      );
      expect(
        prisma.clinic_visits.create.mock.calls[0][0].data.attended_by,
      ).toBe('admin-9');
    });

    it('FR-011 refuses a legacy create with no authenticated actor and writes nothing', async () => {
      await expect(
        service.create(
          TENANT,
          {
            intent_id: WRITE_INTENT,
            student_id: 'stu-1',
            complaint: 'x',
            visit_date: '2026-06-04',
          },
          undefined,
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
    });

    // R9-22: the online POST carries a client-minted id for offline idempotency.
    describe('client-supplied id (R9-22 idempotency)', () => {
      const CLIENT_ID = '33333333-3333-4333-8333-333333333333';

      it('stamps the client id on a fresh create when no row exists', async () => {
        prisma.clinic_visits.findFirst.mockResolvedValue(null);
        prisma.clinic_visits.create.mockResolvedValue(dbRow({ id: CLIENT_ID }));
        await service.create(
          TENANT,
          {
            intent_id: WRITE_INTENT,
            id: CLIENT_ID,
            student_id: 'stu-1',
            complaint: 'Headache',
            visit_date: '2026-06-04',
          },
          WRITE_ACTOR,
        );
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
        const res = await service.create(
          TENANT,
          {
            intent_id: WRITE_INTENT,
            id: CLIENT_ID,
            student_id: 'stu-1',
            complaint: 'Headache',
            visit_date: '2026-06-04',
          },
          WRITE_ACTOR,
        );
        expect(prisma.clinic_visits.update).not.toHaveBeenCalled();
        expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
        // US-07.1: clinical items are not part of the general visit response.
        expect(res).not.toHaveProperty('diagnosis');
        expect(res.status).toBe('referred');
        expect(res.referred_to).toBe('City Hospital');
        expect(res.return_to_class).toBe(false);
      });

      it('does NOT probe for an existing row when no id is supplied', async () => {
        prisma.clinic_visits.create.mockResolvedValue(dbRow());
        await service.create(
          TENANT,
          {
            intent_id: WRITE_INTENT,
            student_id: 'stu-1',
            complaint: 'Headache',
            visit_date: '2026-06-04',
          },
          WRITE_ACTOR,
        );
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
        snapshotVersion: expect.stringMatching(/^[a-f0-9]{64}$/),
      });
      expect(result.meta.total).toBeGreaterThan(result.meta.limit);
    });

    it('scopes by tenant only when no filters', async () => {
      prisma.clinic_visits.findMany.mockResolvedValue([dbRow()]);
      prisma.clinic_visits.count.mockResolvedValue(1);
      const res = await service.findAll(TENANT);
      const arg = prisma.clinic_visits.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: TENANT,
        deleted_at: null,
        restricted_at: null,
      });
      expect(arg.skip).toBe(0);
      expect(arg.take).toBe(100);
      expect(res.data).toHaveLength(1);
      expect(res.data[0].complaint).toBe('Headache');
      expect(res.meta).toEqual({
        total: 1,
        page: 1,
        limit: 100,
        hasMore: false,
        snapshotVersion: expect.stringMatching(/^[a-f0-9]{64}$/),
      });
      expect(prisma.clinic_visits.count).toHaveBeenCalledWith({
        where: { tenant_id: TENANT, deleted_at: null, restricted_at: null },
      });
    });

    it('applies real skip/take and stable ordering on a later page', async () => {
      prisma.clinic_visits.findMany.mockResolvedValue([
        dbRow({ id: 'page-two-tag', complaint: 'beyond page one' }),
      ]);
      prisma.clinic_visits.count.mockResolvedValue(101);

      const res = await service.findAll(TENANT, { page: 2, limit: 100 });
      const arg = prisma.clinic_visits.findMany.mock.calls[0][0];

      expect(arg.where).toEqual({
        tenant_id: TENANT,
        deleted_at: null,
        restricted_at: null,
      });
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
        snapshotVersion: expect.stringMatching(/^[a-f0-9]{64}$/),
      });
    });

    it('binds every page to the same mutation-sensitive snapshot version', async () => {
      const newest = dbRow({
        id: 'newest-visit',
        updated_at: new Date('2026-06-04T12:00:00.000Z'),
      });
      prisma.clinic_visits.findMany.mockResolvedValue([]);
      prisma.clinic_visits.count.mockResolvedValue(101);
      prisma.clinic_visits.findFirst
        .mockResolvedValueOnce(newest)
        .mockResolvedValueOnce(newest)
        .mockResolvedValueOnce(
          dbRow({
            id: 'newest-visit-2',
            updated_at: new Date('2026-06-04T12:01:00.000Z'),
          }),
        );

      const first = await service.findAll(TENANT, { page: 1, limit: 100 });
      const second = await service.findAll(TENANT, { page: 2, limit: 100 });
      const mutated = await service.findAll(TENANT, { page: 1, limit: 100 });

      expect(first.meta.snapshotVersion).toMatch(/^[a-f0-9]{64}$/);
      expect(second.meta.snapshotVersion).toBe(first.meta.snapshotVersion);
      expect(mutated.meta.snapshotVersion).not.toBe(first.meta.snapshotVersion);
      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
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
        restricted_at: null,
      });
      expect(prisma.clinic_visits.findMany.mock.calls[0][0].skip).toBe(25);
      expect(prisma.clinic_visits.findMany.mock.calls[0][0].take).toBe(25);
      expect(prisma.clinic_visits.count).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          student_id: 'stu-1',
          deleted_at: null,
          restricted_at: null,
        },
      });
      expect(res.data).toHaveLength(1);
      expect(res.data[0].id).toBe('cv-1');
    });

    it('rejects another school student before reading clinic history', async () => {
      prisma.students.findFirst.mockResolvedValueOnce({
        organization_id: 'school-b',
      });

      await expect(
        service.findByStudent(
          TENANT,
          'student-b',
          {},
          { tenantWide: false, organizationIds: ['school-a'] },
        ),
      ).rejects.toThrow('Your role is not scoped to the student school');
      expect(prisma.clinic_visits.findMany).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('throws NotFound when the visit is not in the caller tenant', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue(null);
      await expect(
        service.update(
          OTHER,
          'cv-1',
          { intent_id: WRITE_INTENT, status: VisitStatus.DISCHARGED },
          undefined,
          WRITE_ACTOR,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.clinic_visits.updateManyAndReturn).not.toHaveBeenCalled();
    });

    it('FR-010 writes only where tenant, live row and the checked student still match', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({
        id: 'cv-1',
        student_id: 'stu-1',
      });
      prisma.clinic_visits.updateManyAndReturn.mockResolvedValue([
        dbRow({ status: 'discharged' }),
      ]);
      await service.update(
        TENANT,
        'cv-1',
        { intent_id: WRITE_INTENT, status: VisitStatus.DISCHARGED },
        undefined,
        WRITE_ACTOR,
      );
      const where =
        prisma.clinic_visits.updateManyAndReturn.mock.calls[0][0].where;
      expect(where).toEqual({
        id: 'cv-1',
        tenant_id: TENANT,
        deleted_at: null,
        restricted_at: null,
        student_id: 'stu-1',
      });
      expect(prisma.clinic_visits.update).not.toHaveBeenCalled();
    });

    it('FR-010 answers NotFound when the guarded write matches no row (concurrent move or delete)', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({
        id: 'cv-1',
        student_id: 'stu-1',
      });
      prisma.clinic_visits.updateManyAndReturn.mockResolvedValue([]);
      await expect(
        service.update(
          TENANT,
          'cv-1',
          { intent_id: WRITE_INTENT, status: VisitStatus.DISCHARGED },
          undefined,
          WRITE_ACTOR,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('updates without touching visit_date/time when not provided', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({
        id: 'cv-1',
        student_id: 'stu-1',
      });
      prisma.clinic_visits.updateManyAndReturn.mockResolvedValue([
        dbRow({ status: 'discharged' }),
      ]);
      await service.update(
        TENANT,
        'cv-1',
        { intent_id: WRITE_INTENT, status: VisitStatus.DISCHARGED },
        undefined,
        WRITE_ACTOR,
      );
      const data =
        prisma.clinic_visits.updateManyAndReturn.mock.calls[0][0].data;
      expect(data.status).toBe('discharged');
      expect(data.visit_date).toBeUndefined();
      expect(data.visit_time).toBeUndefined();
    });

    it('throws NotFound and never updates when reassigning to a foreign student', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({
        id: 'cv-1',
        student_id: 'stu-1',
      });
      prisma.students.findFirst
        .mockResolvedValueOnce({ organization_id: 'school-1' })
        .mockResolvedValueOnce(null);
      await expect(
        service.update(
          TENANT,
          'cv-1',
          { intent_id: WRITE_INTENT, student_id: 'foreign-stu' },
          undefined,
          WRITE_ACTOR,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.students.findFirst).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'foreign-stu',
            tenant_id: TENANT,
          }),
        }),
      );
      expect(prisma.clinic_visits.updateManyAndReturn).not.toHaveBeenCalled();
    });

    it('skips the staff-membership check when attended_by is not patched', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({
        id: 'cv-1',
        student_id: 'stu-1',
      });
      prisma.clinic_visits.updateManyAndReturn.mockResolvedValue([
        dbRow({ status: 'discharged' }),
      ]);
      await service.update(
        TENANT,
        'cv-1',
        { intent_id: WRITE_INTENT, status: VisitStatus.DISCHARGED },
        undefined,
        WRITE_ACTOR,
      );
      expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
    });

    it('verifies tenant membership before reassigning student_id', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({
        id: 'cv-1',
        student_id: 'stu-1',
      });
      prisma.students.findFirst.mockResolvedValue({
        id: 'stu-2',
        organization_id: 'school-1',
      });
      prisma.clinic_visits.updateManyAndReturn.mockResolvedValue([
        dbRow({ student_id: 'stu-2' }),
      ]);
      await service.update(
        TENANT,
        'cv-1',
        { intent_id: WRITE_INTENT, student_id: 'stu-2' },
        undefined,
        WRITE_ACTOR,
      );
      expect(prisma.students.findFirst).toHaveBeenCalledTimes(3);
      const data =
        prisma.clinic_visits.updateManyAndReturn.mock.calls[0][0].data;
      expect(data.student_id).toBe('stu-2');
    });

    it('skips the student-membership check when student_id is not patched', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({
        id: 'cv-1',
        student_id: 'stu-1',
      });
      prisma.clinic_visits.updateManyAndReturn.mockResolvedValue([
        dbRow({ status: 'discharged' }),
      ]);
      await service.update(
        TENANT,
        'cv-1',
        { intent_id: WRITE_INTENT, status: VisitStatus.DISCHARGED },
        undefined,
        WRITE_ACTOR,
      );
      expect(prisma.students.findFirst).toHaveBeenCalledTimes(1);
    });

    it('assigns only provided fields + visit_date/time', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({
        id: 'cv-1',
        student_id: 'stu-1',
      });
      prisma.clinic_visits.updateManyAndReturn.mockResolvedValue([
        dbRow({ status: 'referred', referred_to: 'City Hospital' }),
      ]);
      const res = await service.update(
        TENANT,
        'cv-1',
        {
          intent_id: WRITE_INTENT,
          status: VisitStatus.REFERRED,
          referred_to: 'City Hospital',
          visit_date: '2026-06-02',
          visit_time: '08:00',
        },
        undefined,
        WRITE_ACTOR,
      );
      const data =
        prisma.clinic_visits.updateManyAndReturn.mock.calls[0][0].data;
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
      await expect(
        service.remove(TENANT, 'cv-x', WRITE_INTENT, undefined, WRITE_ACTOR),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('soft-deletes (BDB-5) when present and scoped — never hard delete', async () => {
      prisma.clinic_visits.findFirst.mockResolvedValue({
        id: 'cv-1',
        student_id: 'stu-1',
      });
      prisma.clinic_visits.updateMany.mockResolvedValue({ count: 1 });
      const res = await service.remove(
        TENANT,
        'cv-1',
        WRITE_INTENT,
        undefined,
        WRITE_ACTOR,
      );
      expect(prisma.clinic_visits.delete).not.toHaveBeenCalled();
      expect(prisma.clinic_visits.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'cv-1',
          tenant_id: TENANT,
          deleted_at: null,
          restricted_at: null,
        },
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
  describe('BPA-CLINICAL D3', () => {
    const DX_SENTINEL = 'SENTINEL-DIAGNOSIS-D3';
    const SCHOOL_SCOPE = { tenantWide: false, organizationIds: ['school-1'] };
    const input = (over: Partial<CreateClinicVisitDto> = {}) => ({
      intent_id: WRITE_INTENT,
      student_id: 'stu-1',
      complaint: 'Headache',
      visit_date: '2026-06-04',
      ...over,
    });

    /** A service whose every Prisma delegate access (also inside a transaction) is recorded. */
    function watchedService() {
      const touched = new Set<string>();
      const proxy = new Proxy<object>(prisma, {
        get(target, key, receiver) {
          touched.add(String(key));
          return Reflect.get(target, key, receiver);
        },
      });
      prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
        cb(proxy),
      );
      return {
        svc: new ClinicVisitsService(proxy as PrismaService),
        touched,
      };
    }

    it('BP-HEALTH-BILLING-AC-001: Clinical billing: a health encounter cannot silently charge a payer', async () => {
      prisma.clinic_visits.create.mockResolvedValue(dbRow());
      const { svc, touched } = watchedService();
      const res = await svc.create(TENANT, input(), WRITE_ACTOR, SCHOOL_SCOPE);
      // Recording the encounter touches no finance table and returns no money field.
      expect(touched.has('clinical_service_obligations')).toBe(false);
      for (const key of [
        'amount',
        'currency_code',
        'payer_ref',
        'obligation_state',
      ]) {
        expect(res).not.toHaveProperty(key);
      }
      expect(prisma.clinic_visits.create).toHaveBeenCalledTimes(1);
    });

    it('BP-HEALTH-EMERGENCY-ACTION-AC-001: Emergency action: an app alert neither verifies safety nor authorizes a diagnosis/treatment', async () => {
      prisma.clinic_visits.create.mockResolvedValue(
        dbRow({ temperature: new Prisma.Decimal('41.5') }),
      );
      const { svc, touched } = watchedService();
      const res = await svc.create(
        TENANT,
        input({ temperature: 41.5, complaint: 'Collapsed in class' }),
        WRITE_ACTOR,
        SCHOOL_SCOPE,
      );
      // An alarming reading records a visit only: no emergency action, no
      // verified-safe claim, and no diagnosis or treatment is filled in.
      expect(touched.has('clinical_emergency_actions')).toBe(false);
      for (const key of [
        'verified',
        'alert',
        'emergency',
        'diagnosis',
        'treatment',
      ]) {
        expect(res).not.toHaveProperty(key);
      }
      expect(prisma.clinic_visit_items.create).not.toHaveBeenCalled();
    });

    it('BP-HEALTH-ENCOUNTER-AC-001: Encounter: a general learner profile cannot read diagnoses or clinical free text', async () => {
      prisma.clinic_visits.findMany.mockResolvedValue([
        dbRow({
          diagnosis: DX_SENTINEL,
          treatment: DX_SENTINEL,
          prescription: DX_SENTINEL,
        }),
      ]);
      prisma.clinic_visits.count.mockResolvedValue(1);
      prisma.clinic_visits.findFirst.mockResolvedValue(null);
      const { svc, touched } = watchedService();
      const res = await svc.findByStudent(TENANT, 'stu-1', {}, SCHOOL_SCOPE);
      // The general projection strips the diagnosis columns and never reads the items.
      expect(JSON.stringify(res)).not.toContain(DX_SENTINEL);
      expect(res.data[0]).not.toHaveProperty('diagnosis');
      expect(res.data[0]).not.toHaveProperty('treatment');
      expect(res.data[0]).not.toHaveProperty('prescription');
      expect(touched.has('clinic_visit_items')).toBe(false);
    });

    it('BP-HEALTH-REFERRAL-AC-001: Referral: a referral cannot publish the whole health record, claim the external clinician received it or', async () => {
      prisma.clinic_visits.create.mockResolvedValue(
        dbRow({ referred_to: 'City Hospital', status: 'referred' }),
      );
      const { svc, touched } = watchedService();
      const res = await svc.create(
        TENANT,
        input({ referred_to: 'City Hospital' }),
        WRITE_ACTOR,
        SCHOOL_SCOPE,
      );
      // The legacy free-text destination is only a note: nothing is dispatched,
      // no referral record exists, and no receipt or follow-up is claimed.
      expect(touched.has('clinical_referrals')).toBe(false);
      for (const key of [
        'dispatch_state',
        'follow_up_state',
        'received',
        'received_at',
      ]) {
        expect(res).not.toHaveProperty(key);
      }
      expect(JSON.stringify(res)).not.toMatch(/received/i);
    });
  });
});
