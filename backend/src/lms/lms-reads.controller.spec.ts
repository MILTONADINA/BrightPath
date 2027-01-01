import { Test, TestingModule } from '@nestjs/testing';
import { LmsReadsController } from './lms-reads.controller';
import { LmsReadsService } from './lms-reads.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { lastValueFrom, of } from 'rxjs';
import type {
  CallHandler,
  ExecutionContext,
  NestInterceptor,
} from '@nestjs/common';
import { INTERCEPTORS_METADATA } from '@nestjs/common/constants';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { FORBIDDEN_PROVIDER_KEYS } from '../common/graph-lms-video-provider-policy-helper';
import { LmsController } from './lms.controller';
import { LmsVideoContractInterceptor } from './lms-video-contract.guard';
import { toLessonView } from './video/lms-video-lessons.helper';

describe('LmsReadsController', () => {
  let controller: LmsReadsController;
  const service = { listMaterials: jest.fn(), studentProgress: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsReadsController],
      providers: [{ provide: LmsReadsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(LmsReadsController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1' }, userRoles: ['teacher'] };

  it('delegates listMaterials with subject, filter and roles', async () => {
    service.listMaterials.mockResolvedValue([]);
    await controller.listMaterials(req, 'c1', 's1', 'cl1');
    expect(service.listMaterials).toHaveBeenCalledWith(
      'u1',
      { courseId: 'c1', subjectId: 's1', classId: 'cl1' },
      ['teacher'],
    );
  });

  it('passes only roles that authorized the LMS route', async () => {
    service.listMaterials.mockResolvedValue([]);
    await controller.listMaterials({
      user: { sub: 'parent-1' },
      userRoles: ['parent', 'nurse'],
      authorizedRoles: ['parent'],
    } as any);

    expect(service.listMaterials).toHaveBeenCalledWith(
      'parent-1',
      { courseId: undefined, subjectId: undefined, classId: undefined },
      ['parent'],
    );
  });

  it('passes empty roles when none attached', async () => {
    service.listMaterials.mockResolvedValue([]);
    await controller.listMaterials({ user: { sub: 'u1' } } as any);
    expect(service.listMaterials).toHaveBeenCalledWith(
      'u1',
      { courseId: undefined, subjectId: undefined, classId: undefined },
      [],
    );
  });

  it('delegates studentProgress with subject, studentId and courseId', async () => {
    service.studentProgress.mockResolvedValue([]);
    await controller.studentProgress('stud1', req, 'c1');
    expect(service.studentProgress).toHaveBeenCalledWith(
      'u1',
      'stud1',
      'c1',
      [],
    );
  });
});

describe('BPB-LMS-CONTENT D4 joined journey', () => {
  it('BP-BLUEPRINT-0627-AC-001: Remove a guardian relationship before reading a published assignment or material', async () => {
    const material = {
      id: 'm1',
      tenant_id: 't1',
      organization_id: 'o1',
      class_id: 'k1',
      course_id: null,
      visibility: 'students_only',
      file_size_bytes: null,
      created_at: new Date(),
      updated_at: new Date(),
    };
    const links: Array<{ student_id: string }> = [{ student_id: 'stu1' }];
    const prisma: any = {
      $transaction: (fn: (tx: object) => Promise<unknown>) => fn(prisma),
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      user_roles: { findMany: jest.fn().mockResolvedValue([]) },
      lms_capability_profile: {
        findMany: jest.fn().mockResolvedValue([{ organization_id: 'o1' }]),
      },
      student_guardians: {
        findMany: jest.fn(() => Promise.resolve([...links])),
      },
      $queryRaw: jest.fn().mockResolvedValue([
        {
          id: 'grant-1',
          projection: 'content',
          state: 'approved',
          publication_version: 1,
          in_window: true,
          verified: true,
          held: false,
        },
      ]),
      lms_material_guardian_grants: {
        findMany: jest.fn().mockResolvedValue([
          {
            organization_id: 'o1',
            material_id: 'm1',
            student_id: 'stu1',
            guardian_user_id: 'g1',
            id: 'grant-1',
            purpose: 'learning_content',
            projection: 'content',
            revoked_at: null,
          },
        ]),
      },
      student_enrollments: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ class_sections: { class_id: 'k1' } }]),
      },
      student_course_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
      lms_external_resource_registry: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      course_materials: { findMany: jest.fn().mockResolvedValue([material]) },
      material_progress: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const joined = new LmsReadsController(new LmsReadsService(prisma));
    const req = {
      user: { sub: 'g1', tenant_id: 't1' },
      userRoles: ['parent'],
    } as never;
    const query = {} as never;
    const before = await joined.listMaterials(req, query);
    expect(before).toHaveLength(1);
    // the guardian's relationship is removed: the otherwise valid identity reads nothing
    links.length = 0;
    prisma.course_materials.findMany.mockClear();
    await expect(joined.listMaterials(req, query)).resolves.toEqual([]);
    expect(prisma.course_materials.findMany).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Feature 72 (BPB-LMS-VIDEO-PROVIDER) D4 anchor, FR-005 / US-72.5: the joined
// read journey. A course-material list route must serialize through the
// opaque-identity contract, and provider identities live only in the
// integration partition. Written, not run (owner order 2026-11-10).
//
// The route-interceptor assertion encodes FR-005 ("contract validation MUST
// reject them"): GET /lms/materials and GET /lms/materials/detailed must carry
// `@UseInterceptors(new LmsVideoContractInterceptor('course_material'))`
// (staged in .git/p5-stage/backend-anchor-and-row-specs/wiring.md).
// ---------------------------------------------------------------------------

function v72RouteContract(handler: unknown): NestInterceptor | undefined {
  const interceptors: unknown[] =
    Reflect.getMetadata(INTERCEPTORS_METADATA, handler as object) ?? [];
  return interceptors.find(
    (i): i is LmsVideoContractInterceptor =>
      i instanceof LmsVideoContractInterceptor,
  );
}

function v72SchemaModel(name: string): string[] {
  const schema = fs.readFileSync(
    path.resolve(__dirname, '../../prisma/schema.prisma'),
    'utf8',
  );
  const block = new RegExp(`^model ${name} \\{([\\s\\S]*?)^\\}`, 'm').exec(
    schema,
  );
  expect(block).not.toBeNull();
  return (block as RegExpExecArray)[1]
    .split('\n')
    .map((line) => line.trim().split(/\s+/)[0])
    .filter((field) => /^[a-z_]+$/.test(field));
}

describe('BPB-LMS-VIDEO-PROVIDER D4 joined journey', () => {
  it('BP-BLUEPRINT-0667-AC-001: Serialize course or timetable records containing join secrets or raw recording URLs', async () => {
    // Both course-material list routes serialize through the contract.
    const listRoute = v72RouteContract(
      LmsReadsController.prototype.listMaterials,
    );
    const detailedRoute = v72RouteContract(
      LmsController.prototype.getMaterialsDetailed,
    );
    expect(listRoute).toBeDefined();
    expect(detailedRoute).toBeDefined();

    // Given a course record carrying a provider join password and a raw
    // recording storage URL comes back from the service ...
    const leaked = [
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        title: 'Live lesson',
        file_url: 'https://cdn.example.test/raw/recording.mp4?token=abc123',
        external_url: null,
        meeting_password: 'hunter2',
      },
    ];
    const service = {
      listMaterials: jest.fn().mockResolvedValue(leaked),
      studentProgress: jest.fn(),
    };
    const controller = new LmsReadsController(service as never);
    const returned = await controller.listMaterials({
      user: { sub: 'u1' },
      userRoles: ['teacher'],
    } as never);
    expect(returned).toBe(leaked); // the handler only delegates; the route serializer guards it

    // ... when the route serializer runs, validation rejects it ...
    const run = (route: NestInterceptor | undefined, body: unknown) =>
      lastValueFrom(
        (route ?? new LmsVideoContractInterceptor('course_material')).intercept(
          {} as ExecutionContext,
          {
            handle: () => of(body),
          } as CallHandler,
        ),
      );
    const error = await run(listRoute, returned).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.LMS_VIDEO_CONTRACT_SECRET_REJECTED,
    );
    expect(
      (
        (error as DomainException).details as { violations: { path: string }[] }
      ).violations
        .map((v) => v.path)
        .sort(),
    ).toEqual(['$[0].file_url', '$[0].meeting_password'].sort());
    expect(JSON.stringify((error as DomainException).details)).not.toMatch(
      /hunter2|abc123/,
    );

    // ... in favour of opaque provider identities, which pass.
    const opaque = [
      {
        id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        title: 'Live lesson',
        video_lesson_ref: 'lesson_5f2c9a0e1b7d',
      },
    ];
    await expect(run(listRoute, opaque)).resolves.toBe(opaque);

    // The lesson view that course and timetable surfaces read carries no
    // provider identity, join material or recording location.
    const view = toLessonView(
      {
        id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        class_id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
        subject_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
        lesson_version: 1,
        status: 'scheduled',
        starts_at: new Date('2026-11-20T06:00:00.000Z'),
        ends_at: new Date('2026-11-20T06:40:00.000Z'),
        school_timezone: 'Africa/Nairobi',
        created_at: new Date('2026-11-12T06:00:00.000Z'),
      },
      'reconciled',
      2,
    );
    await expect(run(detailedRoute, view)).resolves.toBe(view);
    expect(Object.keys(view)).not.toEqual(
      expect.arrayContaining([
        'provider_session_ref',
        'provider_account_ref',
        'idempotency_key',
      ]),
    );

    // Provider identities live only in the integration partition: no course,
    // timetable or lesson table has a provider identity or secret column.
    const providerColumns = new Set([
      ...FORBIDDEN_PROVIDER_KEYS,
      'provider_session_ref',
      'provider_account_ref',
      'capability_hash',
    ]);
    for (const model of [
      'course_materials',
      'timetable_entries',
      'timetables',
      'lms_lessons',
    ]) {
      for (const field of v72SchemaModel(model)) {
        expect(providerColumns.has(field)).toBe(false);
      }
    }
    expect(v72SchemaModel('lms_provider_sessions')).toEqual(
      expect.arrayContaining([
        'provider_session_ref',
        'provider_account_ref',
        'tenant_id',
        'organization_id',
      ]),
    );
    expect(v72SchemaModel('lms_join_grants')).toEqual(
      expect.arrayContaining(['capability_hash']),
    );
  });
});
