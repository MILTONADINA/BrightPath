import { ForbiddenException } from '@nestjs/common';
import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ExecutionContext } from '@nestjs/common';
import request = require('supertest');
import { ReportCardsController } from './report-cards.controller';
import { ReportCardsService } from './report-cards.service';
import { QueueService } from '../../queues/queue.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { ParentChildGuard } from '../../common/guards/parent-child.guard';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import {
  FeatureEntitlementGuard,
  REQUIRED_ENTITLEMENT_KEY,
} from '../../entitlements/feature-entitlement.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { APP_ROLES } from '../../auth/app-roles';
import { ROLES_KEY } from '../../auth/roles.decorator';
import { staffedAt } from '../../teacher/teaching-assignee.spec-helper';

describe('ReportCardsController', () => {
  let controller: ReportCardsController;
  const prisma = staffedAt(
    {
      class_sections: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'c1',
          class_id: 'parent-c1',
          class_teacher_id: null,
          classes: { organization_id: 'org-a' },
          programs: null,
        }),
      },
      staff: { findFirst: jest.fn() },
      classes: { findFirst: jest.fn() },
      timetable_entries: { findFirst: jest.fn() },
      class_subjects: { findFirst: jest.fn() },
      subject_assignments: { findFirst: jest.fn() },
      student_enrollments: { findFirst: jest.fn() },
      terms: {
        findFirst: jest.fn().mockResolvedValue({ academic_year_id: 'year-1' }),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'student-1',
          profile_id: null,
          organization_id: 'org-a',
        }),
      },
      guardians: { findFirst: jest.fn() },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([
          { role: 'admin', organization_id: null },
          { role: 'teacher', organization_id: null },
        ]),
      },
    },
    'org-a',
  );

  // One double per method of each service `controller` calls, so the refusal
  // tests below can assert that none of them ran.
  // Walks the prototype chain: QueueService declares nothing of its own.
  const methodNames = (prototype: object | null): string[] =>
    prototype && prototype !== Object.prototype
      ? [
          ...Object.getOwnPropertyNames(prototype),
          ...methodNames(Reflect.getPrototypeOf(prototype)),
        ]
      : [];
  const doublesOf = (prototype: object): Record<string, jest.Mock> =>
    Object.fromEntries(
      methodNames(prototype)
        .filter((name) => name !== 'constructor')
        .map((name) => [name, jest.fn()]),
    );
  const refusalReports = doublesOf(ReportCardsService.prototype);
  const refusalQueue = doublesOf(QueueService.prototype);

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReportCardsController],
      providers: [
        { provide: ReportCardsService, useValue: refusalReports },
        { provide: QueueService, useValue: refusalQueue },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FeatureEntitlementGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ReportCardsController>(ReportCardsController);
  });

  it.each(['deputy_academics', 'director_of_studies'])(
    'admits %s on single, bulk, and downstream polling-compatible generation',
    (role) => {
      expect(
        Reflect.getMetadata(
          ROLES_KEY,
          ReportCardsController.prototype.generateReportCard,
        ),
      ).toContain(role);
      expect(
        Reflect.getMetadata(
          ROLES_KEY,
          ReportCardsController.prototype.generateBulkReportCards,
        ),
      ).toContain(role);
    },
  );

  describe('generateBulkReportCards', () => {
    it('is backend-gated by the custom_reports entitlement', () => {
      const handler = ReportCardsController.prototype.generateBulkReportCards;
      const guards =
        (Reflect.getMetadata(GUARDS_METADATA, handler) as
          Array<{ name?: string }> | undefined) ?? [];
      expect(guards.map((guard) => guard.name)).toContain(
        'FeatureEntitlementGuard',
      );
      expect(Reflect.getMetadata(REQUIRED_ENTITLEMENT_KEY, handler)).toBe(
        'custom_reports',
      );
    });

    it('should offload to queue and return jobId', async () => {
      const mockSvc = { generateReportCard: jest.fn() };
      const mockQueue = {
        generateBulkReportCards: jest.fn().mockResolvedValue({ id: 'job-1' }),
      };
      const mod = await Test.createTestingModule({
        controllers: [ReportCardsController],
        providers: [
          { provide: ReportCardsService, useValue: mockSvc },
          { provide: QueueService, useValue: mockQueue },
          { provide: PrismaService, useValue: prisma },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(ParentChildGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(FeatureEntitlementGuard)
        .useValue({ canActivate: () => true })
        .compile();
      const ctrl = mod.get(ReportCardsController);
      const req = {
        user: { sub: 'u1', tenant_id: 't1' },
        authorizedRoles: [APP_ROLES.ADMIN],
      };
      const result = await ctrl.generateBulkReportCards('c1', 'term-1', req);
      expect(result).toEqual({
        message: 'Bulk report generation started',
        jobId: 'job-1',
      });
    });

    it('denies an unassigned teacher before enqueueing', async () => {
      const queue = { generateBulkReportCards: jest.fn() };
      const localPrisma = staffedAt(
        {
          ...prisma,
          class_sections: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'foreign-section',
              class_id: 'parent-class',
              class_teacher_id: null,
              classes: { organization_id: 'org-a' },
              programs: null,
            }),
          },
          staff: {
            findFirst: jest.fn().mockResolvedValue({ id: 'staff-other' }),
          },
          classes: {
            findFirst: jest.fn().mockResolvedValue({ class_teacher_id: null }),
          },
          timetable_entries: { findFirst: jest.fn().mockResolvedValue(null) },
          class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
        },
        'org-a',
      );
      const mod = await Test.createTestingModule({
        controllers: [ReportCardsController],
        providers: [
          { provide: ReportCardsService, useValue: {} },
          { provide: QueueService, useValue: queue },
          { provide: PrismaService, useValue: localPrisma },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(FeatureEntitlementGuard)
        .useValue({ canActivate: () => true })
        .compile();
      const ctrl = mod.get(ReportCardsController);

      await expect(
        ctrl.generateBulkReportCards('foreign-section', 'term-1', {
          user: { sub: 'teacher-other', tenant_id: 't1' },
          authorizedRoles: [APP_ROLES.TEACHER],
        }),
      ).rejects.toThrow('classes you teach');
      expect(queue.generateBulkReportCards).not.toHaveBeenCalled();
    });
  });

  describe('generateReportCard — sets PDF headers and ends response with buffer', () => {
    it('writes Content-Type=application/pdf and ends with the buffer', async () => {
      const buffer = Buffer.from('PDF-CONTENT');
      const mockSvc = {
        generateReportCard: jest.fn().mockResolvedValue(buffer),
      };
      const mockQueue = { generateBulkReportCards: jest.fn() };
      const mod = await Test.createTestingModule({
        controllers: [ReportCardsController],
        providers: [
          { provide: ReportCardsService, useValue: mockSvc },
          { provide: QueueService, useValue: mockQueue },
          { provide: PrismaService, useValue: prisma },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(ParentChildGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(FeatureEntitlementGuard)
        .useValue({ canActivate: () => true })
        .compile();
      const ctrl = mod.get(ReportCardsController);

      const res: any = {
        setHeader: jest.fn(),
        end: jest.fn(),
      };
      await ctrl.generateReportCard(
        'student-1',
        'term-1',
        {
          user: { sub: 'u1', tenant_id: 'tenant-1' },
          authorizedRoles: [APP_ROLES.ADMIN],
        } as any,
        res,
      );
      expect(mockSvc.generateReportCard).toHaveBeenCalledWith(
        'student-1',
        'term-1',
        'tenant-1',
      );
      // Feature 79 FR-007: headers come from setDownloadHeaders().
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Type',
        'application/pdf',
      );
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Disposition',
        'attachment; filename="report-card-student-1.pdf"; ' +
          "filename*=UTF-8''report-card-student-1.pdf",
      );
      expect(res.setHeader).toHaveBeenCalledWith(
        'X-Content-Type-Options',
        'nosniff',
      );
      expect(res.setHeader).toHaveBeenCalledWith(
        'Content-Length',
        buffer.length,
      );
      expect(res.end).toHaveBeenCalledWith(buffer);
    });

    it('denies an unrelated teacher before rendering the PDF', async () => {
      const mockSvc = { generateReportCard: jest.fn() };
      const localPrisma = staffedAt(
        {
          ...prisma,
          student_enrollments: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ class_section_id: 'foreign-section' }),
          },
          class_sections: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'foreign-section',
              class_id: 'foreign-class',
              class_teacher_id: null,
              classes: { organization_id: 'org-a' },
              programs: null,
            }),
          },
          staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-u1' }) },
          classes: {
            findFirst: jest.fn().mockResolvedValue({ class_teacher_id: null }),
          },
          timetable_entries: { findFirst: jest.fn().mockResolvedValue(null) },
          class_subjects: { findFirst: jest.fn().mockResolvedValue(null) },
        },
        'org-a',
      );
      const mod = await Test.createTestingModule({
        controllers: [ReportCardsController],
        providers: [
          { provide: ReportCardsService, useValue: mockSvc },
          { provide: QueueService, useValue: {} },
          { provide: PrismaService, useValue: localPrisma },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(ParentChildGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(FeatureEntitlementGuard)
        .useValue({ canActivate: () => true })
        .compile();
      const ctrl = mod.get(ReportCardsController);

      await expect(
        ctrl.generateReportCard(
          'student-foreign',
          'term-1',
          {
            user: { sub: 'teacher-u1', tenant_id: 'tenant-1' },
            authorizedRoles: [APP_ROLES.TEACHER],
          } as any,
          { set: jest.fn(), end: jest.fn() } as any,
        ),
      ).rejects.toThrow(/classes you teach/);
      expect(mockSvc.generateReportCard).not.toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('generateReportCard — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.generateReportCard, controller, [
          'param1',
          undefined,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
          {
            status: () => ({ json: () => {} }),
            json: () => {},
            header: () => {},
            setHeader: () => {},
            end: () => {},
          },
        ]),
      ForbiddenException,
    );
  });

  it('generateBulkReportCards — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.generateBulkReportCards, controller, [
          'param1',
          undefined,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ]),
      ForbiddenException,
    );
  });

  // ========== INPUT VALIDATION: ParseUUIDPipe on ids + termId ==========
  // Non-UUID studentId/classId/termId must 400 at the pipe (never reach Prisma
  // on @db.Uuid columns → P2023 500), and an omitted termId must 400 (never
  // pass `undefined` into the where-clause → cross-term data leak).
  describe('ParseUUIDPipe rejects non-UUID ids and missing termId (HTTP)', () => {
    const UUID = '11111111-1111-1111-1111-111111111111';
    let app: INestApplication;
    const svc = {
      generateReportCard: jest.fn().mockResolvedValue(Buffer.from('PDF')),
    };
    const queue = {
      generateBulkReportCards: jest.fn().mockResolvedValue({ id: 'job-9' }),
    };
    const setUser = {
      canActivate: (ctx: ExecutionContext) => {
        ctx.switchToHttp().getRequest().user = { sub: 'u1', tenant_id: 't1' };
        ctx.switchToHttp().getRequest().authorizedRoles = [APP_ROLES.ADMIN];
        return true;
      },
    };

    beforeAll(async () => {
      const mod = await Test.createTestingModule({
        controllers: [ReportCardsController],
        providers: [
          { provide: ReportCardsService, useValue: svc },
          { provide: QueueService, useValue: queue },
          { provide: PrismaService, useValue: prisma },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue(setUser)
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(ParentChildGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(FeatureEntitlementGuard)
        .useValue({ canActivate: () => true })
        .compile();
      app = mod.createNestApplication();
      app.setGlobalPrefix('api/v1');
      await app.init();
    });

    afterAll(async () => {
      await app.close();
    });

    afterEach(() => jest.clearAllMocks());

    it('400s non-UUID studentId without touching the service', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/report-cards/student/not-a-uuid?termId=${UUID}`)
        .expect(400);
      expect(svc.generateReportCard).not.toHaveBeenCalled();
    });

    it('400s a missing termId (no silent cross-term aggregation)', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/report-cards/student/${UUID}`)
        .expect(400);
      expect(svc.generateReportCard).not.toHaveBeenCalled();
    });

    it('400s a non-UUID termId', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/report-cards/student/${UUID}?termId=bogus`)
        .expect(400);
      expect(svc.generateReportCard).not.toHaveBeenCalled();
    });

    it('200s and calls the service when studentId + termId are valid UUIDs', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/report-cards/student/${UUID}?termId=${UUID}`)
        .expect(200);
      expect(svc.generateReportCard).toHaveBeenCalledWith(UUID, UUID, 't1');
    });

    it('400s non-UUID classId on the bulk route without queueing', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/report-cards/class/not-a-uuid/bulk?termId=${UUID}`)
        .expect(400);
      expect(queue.generateBulkReportCards).not.toHaveBeenCalled();
    });

    it('400s a missing termId on the bulk route', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/report-cards/class/${UUID}/bulk`)
        .expect(400);
      expect(queue.generateBulkReportCards).not.toHaveBeenCalled();
    });

    it('queues bulk generation when classId + termId are valid UUIDs', async () => {
      await request(app.getHttpServer())
        .get(`/api/v1/report-cards/class/${UUID}/bulk?termId=${UUID}`)
        .expect(200);
      expect(queue.generateBulkReportCards).toHaveBeenCalledWith({
        classId: UUID,
        termId: UUID,
        tenantId: 't1',
        userId: 'u1',
      });
    });
  });

  // ========== RATE LIMIT: expensive synchronous PDF render ==========
  // GET /report-cards/student/:studentId renders a PDF per call. It must carry a
  // strict @Throttle keyed to a CONFIGURED throttler ('long' in app.module) —
  // an override under an unconfigured name (e.g. 'default') would be inert.
  it('generateReportCard carries a @Throttle on the configured "long" throttler', () => {
    const handler = ReportCardsController.prototype.generateReportCard;
    const limit = Reflect.getMetadata('THROTTLER:LIMITlong', handler);
    const ttl = Reflect.getMetadata('THROTTLER:TTLlong', handler);
    expect(limit).toBeDefined();
    expect(typeof limit).toBe('number');
    expect(limit).toBeLessThanOrEqual(30);
    expect(ttl).toBe(60000);
  });

  const serviceMockBags = (): Record<string, object> => ({
    prisma,
    refusalReports,
    refusalQueue,
  });
  const mocksIn = (
    value: object,
    path: string,
    depth: number,
  ): [string, jest.Mock][] =>
    Object.entries(value).flatMap(([key, v]): [string, jest.Mock][] =>
      jest.isMockFunction(v)
        ? [[path + '.' + key, v]]
        : v && typeof v === 'object' && depth < 2
          ? mocksIn(v, path + '.' + key, depth + 1)
          : [],
    );
  const allServiceMocks = (): [string, jest.Mock][] =>
    Object.entries(serviceMockBags()).flatMap(([bag, value]) =>
      mocksIn(value, bag, 0),
    );
  const calledServiceMocks = (): { method: string; args: unknown[][] }[] =>
    allServiceMocks()
      .filter(([, m]) => m.mock.calls.length > 0)
      .map(([method, m]) => ({ method, args: m.mock.calls }));
  /** The malformed request is refused with `error` and no service (hence no Prisma call) runs. */
  async function expectRefusedBeforeAnyService(
    call: () => unknown,
    error: new (...args: never[]) => Error,
  ): Promise<void> {
    // An empty list would make the last line unable to fail.
    expect(allServiceMocks().length).toBeGreaterThan(0);
    allServiceMocks().forEach(([, m]) => m.mockClear());
    await expect(Promise.resolve().then(call)).rejects.toThrow(error);
    expect(calledServiceMocks()).toEqual([]);
  }
});

// ---------------------------------------------------------------------------
// Feature 02 (BPA-ACADEMIC-STRUCTURE) D4 anchor: the joined report-card route
// accepts no client-calculated total, percentage or letter. Forged query keys
// are dropped at the controller boundary and the service is asked to
// recompute from ids alone (features/feature-02-academic-structure.md SC-004).
// ---------------------------------------------------------------------------
describe('BPA-ACADEMIC-STRUCTURE D4', () => {
  const UUID = '22222222-2222-2222-2222-222222222222';
  let app: INestApplication;
  const svc = {
    generateReportCard: jest.fn().mockResolvedValue(Buffer.from('PDF')),
  };
  const queue = {
    generateBulkReportCards: jest.fn().mockResolvedValue({ id: 'job-02' }),
  };
  const prismaStub = staffedAt(
    {
      class_sections: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'c1',
          class_id: 'parent-c1',
          class_teacher_id: null,
          classes: { organization_id: 'org-a' },
          programs: null,
        }),
      },
      staff: { findFirst: jest.fn() },
      classes: { findFirst: jest.fn() },
      timetable_entries: { findFirst: jest.fn() },
      class_subjects: { findFirst: jest.fn() },
      subject_assignments: { findFirst: jest.fn() },
      student_enrollments: { findFirst: jest.fn() },
      terms: {
        findFirst: jest.fn().mockResolvedValue({ academic_year_id: 'year-1' }),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({
          id: UUID,
          profile_id: null,
          organization_id: 'org-a',
        }),
      },
      guardians: { findFirst: jest.fn() },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
    },
    'org-a',
  );

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      controllers: [ReportCardsController],
      providers: [
        { provide: ReportCardsService, useValue: svc },
        { provide: QueueService, useValue: queue },
        { provide: PrismaService, useValue: prismaStub },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          const req = ctx.switchToHttp().getRequest();
          req.user = { sub: 'u1', tenant_id: 't1' };
          req.authorizedRoles = [APP_ROLES.ADMIN];
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FeatureEntitlementGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = mod.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('BP-BLUEPRINT-0176-R02-AC-001: Assessment policy: Client calculations cannot become authoritative academic results', async () => {
    const forged =
      'total=100&percentage=100&letter=A&letter_grade=A%2B&contribution=30';
    await request(app.getHttpServer())
      .get(`/api/v1/report-cards/student/${UUID}?termId=${UUID}&${forged}`)
      .send({ total: '100', letter_grade: 'A+' })
      .expect(200);
    // Only the ids and the server-derived tenant reach the computation.
    expect(svc.generateReportCard).toHaveBeenCalledTimes(1);
    expect(svc.generateReportCard).toHaveBeenCalledWith(UUID, UUID, 't1');

    await request(app.getHttpServer())
      .get(`/api/v1/report-cards/class/${UUID}/bulk?termId=${UUID}&${forged}`)
      .expect(200);
    expect(queue.generateBulkReportCards).toHaveBeenCalledWith({
      classId: UUID,
      termId: UUID,
      tenantId: 't1',
      userId: 'u1',
    });
  });
});
