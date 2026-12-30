import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { CounselingActor } from './counseling-actor';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingCaseNotesService } from './counseling-case-notes.service';
import { CounselingReferralsService } from './counseling-referrals.service';
import { CreateReferralDto, ReferralStatusDto } from './dto/referral.dto';
import { Prisma } from '@prisma/client';
import { WelfareRecordsService } from './welfare-records.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  WelfareCategory,
  WelfareSeverity,
} from './dto/create-welfare-record.dto';
import { WelfareStatus } from './dto/create-welfare-record.dto';
import { scopeFromRoleRowsForCapabilities } from '../common/organization-scope.helper';
import { COUNSELING_ROLES } from './counseling.access';

const TENANT = 't-1';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };
const SCHOOL_A_FROM_MIXED_ROLES = scopeFromRoleRowsForCapabilities(
  [
    { role: 'counselor', organization_id: 'school-a' },
    { role: 'student', organization_id: 'school-b' },
  ],
  COUNSELING_ROLES,
);

const sqlText = (query: Prisma.Sql) => query.strings.join(' ');

const row = (over: Record<string, unknown> = {}) => ({
  id: 'w-1',
  tenant_id: TENANT,
  student_id: 'stu-1',
  category: 'mental_health',
  severity: 'low',
  description: 'desc',
  status: 'open',
  reported_by: 'Counselor',
  reported_at: new Date('2026-06-04T10:00:00.000Z'),
  resolved_at: null,
  resolved_by: null,
  created_at: new Date('2026-06-04T10:00:00.000Z'),
  updated_at: new Date('2026-06-04T10:00:00.000Z'),
  ...over,
});

describe('WelfareRecordsService', () => {
  let service: WelfareRecordsService;
  let prisma: {
    welfare_records: {
      create: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    students: { findMany: jest.Mock; findFirst: jest.Mock };
    $queryRaw: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      welfare_records: {
        create: jest.fn().mockResolvedValue(row()),
        findMany: jest.fn().mockResolvedValue([row()]),
        findFirst: jest.fn().mockResolvedValue({ id: 'w-1' }),
        update: jest.fn().mockResolvedValue(row({ status: 'resolved' })),
      },
      students: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'stu-1',
            first_name: 'Ada',
            last_name: 'Lovelace',
            admission_number: 'ADM-1',
          },
        ]),
        findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }),
      },
      $queryRaw: jest.fn().mockResolvedValue([row()]),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WelfareRecordsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(WelfareRecordsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('fails closed when the controller omits route-authorizing scope', async () => {
      await expect(
        service.create(TENANT, undefined, {
          student_id: 'stu-1',
          category: WelfareCategory.OTHER,
          severity: WelfareSeverity.LOW,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    it('rejects a referenced student outside the authorizing school', async () => {
      prisma.students.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.create(TENANT, SCHOOL_A_FROM_MIXED_ROLES, {
          student_id: 'student-school-b',
          category: WelfareCategory.OTHER,
          severity: WelfareSeverity.LOW,
        }),
      ).rejects.toThrow('Student student-school-b not found');
      expect(prisma.students.findFirst.mock.calls[0][0].where).toEqual({
        id: 'student-school-b',
        tenant_id: TENANT,
        deleted_at: null,
        organization_id: { in: ['school-a'] },
      });
      expect(prisma.welfare_records.create).not.toHaveBeenCalled();
    });

    it('rejects a student outside the caller tenant (404, no insert)', async () => {
      prisma.students.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.create(TENANT, TENANT_WIDE, {
          student_id: 'foreign-stu',
          category: WelfareCategory.MENTAL_HEALTH,
          severity: WelfareSeverity.LOW,
        }),
      ).rejects.toThrow('Student foreign-stu not found');
      expect(prisma.students.findFirst.mock.calls[0][0].where).toEqual({
        id: 'foreign-stu',
        tenant_id: TENANT,
        deleted_at: null,
      });
      expect(prisma.welfare_records.create).not.toHaveBeenCalled();
    });

    it('persists a tenant-scoped open case and joins the student', async () => {
      const res = await service.create(TENANT, TENANT_WIDE, {
        student_id: 'stu-1',
        category: WelfareCategory.MENTAL_HEALTH,
        severity: WelfareSeverity.LOW,
        description: 'd',
        reported_by: 'Counselor',
      });
      const data = prisma.welfare_records.create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe(TENANT);
      expect(data.status).toBe('open');
      expect(data.reported_by).toBe('Counselor');
      expect(res.student?.admission_number).toBe('ADM-1');
    });

    it('defaults description to empty and reported_by to null', async () => {
      await service.create(TENANT, TENANT_WIDE, {
        student_id: 'stu-1',
        category: WelfareCategory.OTHER,
        severity: WelfareSeverity.HIGH,
      });
      const data = prisma.welfare_records.create.mock.calls[0][0].data;
      expect(data.description).toBe('');
      expect(data.reported_by).toBeNull();
    });
  });

  describe('findAll', () => {
    it('joins confidential welfare rows through the authorizing school only', async () => {
      await service.findAll(TENANT, SCHOOL_A_FROM_MIXED_ROLES, { limit: 100 });
      const query = prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql;
      expect(sqlText(query)).toContain('s.organization_id IN');
      expect(query.values).toContain('school-a');
      expect(query.values).not.toContain('school-b');
    });

    it('lists all tenant cases', async () => {
      await service.findAll(TENANT, TENANT_WIDE, { limit: 100 });
      expect(sqlText(prisma.$queryRaw.mock.calls[0][0])).not.toContain(
        's.organization_id IN',
      );
    });

    it('filters by studentId when given', async () => {
      await service.findAll(TENANT, TENANT_WIDE, {
        limit: 100,
        studentId: 'stu-1',
      });
      expect(sqlText(prisma.$queryRaw.mock.calls[0][0])).toContain(
        'wr.student_id =',
      );
      expect(prisma.$queryRaw.mock.calls[0][0].values).toContain('stu-1');
    });

    it('returns a null student when none matches the join', async () => {
      prisma.students.findMany.mockResolvedValueOnce([]);
      const res = await service.findAll(TENANT, TENANT_WIDE, { limit: 100 });
      expect(res.data[0].student).toBeNull();
    });

    it('returns authoritative page metadata and the older cursor row', async () => {
      prisma.$queryRaw
        .mockResolvedValueOnce([{ id: 'w-100' }])
        .mockResolvedValueOnce([row({ id: 'w-101' })])
        .mockResolvedValueOnce([{ total: 101 }]);

      const res = await service.findAll(TENANT, TENANT_WIDE, {
        limit: 1,
        cursor: 'w-100',
      });

      expect(res.data[0].id).toBe('w-101');
      expect(res.meta).toEqual({
        total: 101,
        limit: 1,
        hasMore: false,
        nextCursor: null,
      });
    });
  });

  describe('updateStatus', () => {
    it('stamps resolved_at + resolved_by when resolving', async () => {
      await service.updateStatus(TENANT, 'w-1', {
        status: WelfareStatus.RESOLVED,
        resolved_by: 'Head',
      });
      const call = prisma.welfare_records.update.mock.calls[0][0];
      // The write itself is tenant-scoped, not keyed by the record id alone.
      expect(call.where).toEqual({ id: 'w-1', tenant_id: TENANT });
      const data = call.data;
      expect(data.status).toBe('resolved');
      expect(data.resolved_at).toBeInstanceOf(Date);
      expect(data.resolved_by).toBe('Head');
    });

    it('clears resolution fields for a non-resolved status', async () => {
      await service.updateStatus(TENANT, 'w-1', {
        status: WelfareStatus.MONITORING,
      });
      const data = prisma.welfare_records.update.mock.calls[0][0].data;
      expect(data.status).toBe('monitoring');
      expect(data.resolved_at).toBeNull();
      expect(data.resolved_by).toBeNull();
    });

    it('throws NotFound when the case is absent', async () => {
      prisma.welfare_records.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.updateStatus(TENANT, 'w-x', { status: WelfareStatus.OPEN }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});

describe('counseling server primitives', () => {
  const TENANT_R = '10000000-0000-4000-8000-00000000d311';
  const SCHOOL_R = '20000000-0000-4000-8000-00000000d311';
  const CASE_R = '60000000-0000-4000-8000-00000000d311';
  const LEARNER_L = '50000000-0000-4000-8000-00000000d311';
  const TEACHER_T = '30000000-0000-4000-8000-00000000d3a3';
  const INTENT_R = '70000000-0000-4000-8000-00000000d311';
  const PROFESSIONAL_NOTE = 'Professional note: disclosed family illness';

  type Row = Record<string, unknown>;
  const teacher: CounselingActor = { tenantId: TENANT_R, actorId: TEACHER_T };

  /**
   * Teacher T's school, behind a recorder of every table the referral path
   * touches. Learner L's attendance and grades trend downward and health and
   * finance rows exist, so any read of them would be visible.
   */
  function referralWorld() {
    const referrals: Row[] = [];
    const touched = new Set<string>();
    const unrelated = {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    };
    const tables: Record<string, unknown> = {
      students: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: SCHOOL_R }),
      },
      staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-t' }) },
      student_enrollments: {
        findFirst: jest.fn().mockResolvedValue({ id: 'enrolment-1' }),
      },
      counseling_referrals: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            referrals.find(
              (row) =>
                row.intent_id === where.intent_id &&
                row.referrer_principal_id === where.referrer_principal_id,
            ) ?? null,
          ),
        ),
        findMany: jest.fn(() => Promise.resolve([...referrals])),
        create: jest.fn(({ data }: { data: Row }) => {
          const row = {
            id: `referral-${referrals.length + 1}`,
            status: 'submitted',
            status_at: new Date('2026-11-12T08:00:00.000Z'),
            created_at: new Date('2026-11-12T08:00:00.000Z'),
            ...data,
          };
          referrals.push(row);
          return Promise.resolve(row);
        }),
      },
      attendance_records: unrelated,
      grades: unrelated,
      health_records: unrelated,
      fee_invoices: unrelated,
    };
    const db: Record<string, unknown> = new Proxy(tables, {
      get(target, prop) {
        if (prop === '$transaction') {
          return (cb: (tx: unknown) => unknown) => cb(db);
        }
        if (typeof prop === 'string' && prop !== 'then') touched.add(prop);
        return target[prop as string];
      },
    });
    const audit = {
      log: jest.fn(),
      logAwait: jest.fn().mockResolvedValue(undefined),
    };
    const capability = {
      has: jest.fn(
        (_tenant: string, _school: string, _actor: string, id: string) =>
          Promise.resolve(id === 'counseling.referral.create'),
      ),
    } as unknown as CounselingCapabilityService;
    return {
      referrals,
      touched,
      unrelated,
      service: new CounselingReferralsService(
        db as unknown as PrismaService,
        audit as unknown as AuditService,
        capability,
      ),
      /** The professional note partition of the case opened from it. */
      notes: new CounselingCaseNotesService(
        {
          counseling_cases: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ id: CASE_R, organization_id: SCHOOL_R }),
          },
          counseling_case_assignments: { findFirst: jest.fn() },
          counseling_case_note_versions: {
            findMany: jest.fn().mockResolvedValue([
              {
                id: 'note-1',
                version: 1,
                body_encrypted: PROFESSIONAL_NOTE,
              },
            ]),
          },
        } as never,
        { decrypt: (text: string) => text } as never,
        audit as unknown as AuditService,
        capability,
      ),
    };
  }

  const referral = (over: Partial<CreateReferralDto> = {}) =>
    ({
      learner_id: LEARNER_L,
      category_code: 'wellbeing',
      reason_short: 'Marks and attendance dropping',
      intent_id: INTENT_R,
      ...over,
    }) as CreateReferralDto;

  function expectStatusOnly(projection: ReferralStatusDto): void {
    expect(Object.keys(projection).sort()).toEqual([
      'id',
      'status',
      'status_at',
    ]);
    const text = JSON.stringify(projection);
    for (const leak of [
      LEARNER_L,
      CASE_R,
      'Marks and attendance',
      'wellbeing',
      'risk',
      'grade',
      'health',
      'finance',
      PROFESSIONAL_NOTE,
    ]) {
      expect(text).not.toContain(leak);
    }
  }

  it('BP-COUNSEL-REFERRAL-AC-001: A teacher referral cannot reveal professional notes or unrelated', async () => {
    const w = referralWorld();

    // Teacher T submits the same referral twice with one intent_id.
    const first = await w.service.createReferral(teacher, referral());
    const second = await w.service.createReferral(teacher, referral());
    expect(w.referrals).toHaveLength(1);
    expect(second).toEqual(first);
    expectStatusOnly(first);
    // The status is the submitted state, never a derived risk class.
    expect(first.status).toBe('submitted');

    const mine = await w.service.listMine(teacher, { limit: 25 });
    expect(mine.items).toHaveLength(1);
    mine.items.forEach(expectStatusOnly);

    // No attendance, grade, health or finance row was ever read.
    expect([...w.touched].sort()).toEqual([
      'counseling_referrals',
      'staff',
      'student_enrollments',
      'students',
    ]);
    expect(w.unrelated.findFirst).not.toHaveBeenCalled();
    expect(w.unrelated.findMany).not.toHaveBeenCalled();

    // The professional notes of the case stay behind the non-revealing 404.
    const refused = await w.notes
      .listNotes(teacher, CASE_R, { limit: 25 })
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(refused).toBeInstanceOf(HttpException);
    expect((refused as HttpException).getStatus()).toBe(404);
    expect((refused as HttpException).getResponse()).toMatchObject({
      code: ErrorCode.COUNSELING_CASE_NOT_FOUND,
    });
    expect(
      JSON.stringify((refused as HttpException).getResponse()),
    ).not.toContain(PROFESSIONAL_NOTE);
  });
});
