import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateCourseMaterialDto } from './dto/create-course-material.dto';
import { Test, TestingModule } from '@nestjs/testing';
import { LmsMaterialsCreateController } from './lms-materials-create.controller';
import { LmsMaterialsCreateService } from './lms-materials-create.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { LmsFilesOffGuard } from './lms-files-off.guard';
import { LMS_MATERIAL_CREATE_THROTTLE } from './lms-rate-limits';

describe('LmsMaterialsCreateController', () => {
  let controller: LmsMaterialsCreateController;
  const service = {
    create: jest.fn(),
    uploadFile: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsMaterialsCreateController],
      providers: [{ provide: LmsMaterialsCreateService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(LmsMaterialsCreateController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  it('delegates create with the JWT subject and dto', async () => {
    service.create.mockResolvedValue({ id: 'm1' });
    const dto = { title: 'Notes', material_type: 'document' } as any;
    const out = await controller.create(dto, req);
    expect(service.create).toHaveBeenCalledWith('u1', dto, []);
    expect(out).toEqual({ id: 'm1' });
  });

  it('FR-008 / FR-009 / US-66.5: the upload route is guarded files-off ahead of multipart parsing', () => {
    const handler = LmsMaterialsCreateController.prototype.uploadFile;
    expect(Reflect.getMetadata('__guards__', handler)).toContain(
      LmsFilesOffGuard,
    );
    // Guards run before interceptors, so FileInterceptor never parses bytes.
    expect(Reflect.getMetadata('__interceptors__', handler)).toHaveLength(1);
  });

  it('rate limits create per principal (long-tier override)', () => {
    const handler = LmsMaterialsCreateController.prototype.create;
    expect(Reflect.getMetadata('THROTTLER:LIMITlong', handler)).toBe(
      LMS_MATERIAL_CREATE_THROTTLE.long.limit,
    );
    expect(Reflect.getMetadata('THROTTLER:TTLlong', handler)).toBe(60000);
  });
});

describe('BPB-LMS-CONTENT D4 joined journey', () => {
  const TEACHER_ROUTE_ROWS = [{ role: 'teacher', organization_id: null }];
  const COURSE = '11111111-1111-4111-8111-111111111111';
  const CLASS = '22222222-2222-4222-8222-222222222222';
  const SUBJECT = '33333333-3333-4333-8333-333333333333';
  const body = (over: Record<string, unknown> = {}) => ({
    title: 'Fractions',
    material_type: 'link',
    category: 'notes',
    description: 'inert text',
    description_locale: 'en',
    external_url: 'https://learn.example.org/fractions',
    course_id: COURSE,
    ...over,
  });
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const validated = (input: Record<string, unknown>) =>
    pipe.transform(input, { type: 'body', metatype: CreateCourseMaterialDto });
  const send = async (
    controller: LmsMaterialsCreateController,
    input: Record<string, unknown>,
    req: never,
  ) => controller.create((await validated(input)) as never, req);

  function joined() {
    const created: any[] = [];
    const prisma: any = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      organizations: { findMany: jest.fn().mockResolvedValue([{ id: 'o1' }]) },
      courses: { findFirst: jest.fn().mockResolvedValue({ id: COURSE }) },
      subjects: {
        findFirst: jest.fn().mockResolvedValue({
          id: SUBJECT,
          departments: { organization_id: 'o1' },
        }),
      },
      classes: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: CLASS, organization_id: 'o1' }),
      },
      lms_content_policies: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'p1',
          categories: ['notes'],
          locales: ['en'],
          description_min_chars: 0,
          description_max_chars: 40,
          review_separation_required: true,
        }),
      },
      lms_governance_versions: { findFirst: jest.fn() },
      lms_external_resource_registry: {
        findMany: jest.fn().mockResolvedValue([
          {
            host: 'learn.example.org',
            allow_subdomains: false,
            path_prefix: '/',
            redirect_policy: 'none',
            tracking_params_allowed: false,
            age_safety_status: 'approved',
            accessibility_status: 'approved',
            link_status: 'available',
            alternative_url: null,
          },
        ]),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
      },
      lms_material_publication_versions: {
        create: jest.fn().mockResolvedValue({}),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      course_materials: {
        create: jest.fn(({ data }: any) => {
          const row = {
            id: 'm1',
            created_at: new Date(),
            updated_at: new Date(),
            ...data,
          };
          created.push(row);
          return Promise.resolve(row);
        }),
      },
    };
    prisma.$transaction = jest.fn((fn: any) => fn(prisma));
    const controller = new LmsMaterialsCreateController(
      new LmsMaterialsCreateService(prisma),
    );
    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
      authorizedRoleRows: TEACHER_ROUTE_ROWS,
    } as never;
    return { controller, created, req };
  }

  it('BP-BLUEPRINT-0628-AC-001: Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row', async () => {
    // no protected partition field can ride in on the ordinary material route
    for (const field of [
      'answer_key',
      'moderation_evidence',
      'accommodation',
      'research_data',
    ]) {
      await expect(
        validated(body({ [field]: 'secret' })),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    const { controller, created, req } = joined();
    await send(controller, body(), req);
    expect(
      Object.keys(created[0]).some((k) =>
        /answer|moderation|accommodation|research/.test(k),
      ),
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0629-AC-001: Submit no anchor, both anchors or a cross-school class and subject', async () => {
    const { controller, created, req } = joined();
    const run = (over: Record<string, unknown>) =>
      send(controller, body(over), req);
    await expect(run({ course_id: undefined })).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.ANCHOR_INVALID' },
    });
    await expect(
      run({ class_id: CLASS, subject_id: SUBJECT }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.ANCHOR_INVALID' },
    });
    expect(created).toHaveLength(0);
    await expect(run({})).resolves.toMatchObject({
      publication_state: 'draft',
    });
  });

  it('BP-BLUEPRINT-0630-AC-001: Create material with an invalid category or an oversized unsafe description', async () => {
    const { controller, created, req } = joined();
    await expect(
      send(controller, body({ category: 'misc-anything' }), req),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.METADATA_INVALID' },
    });
    // the hard DTO bound refuses an absurd description before the policy is even read
    await expect(
      validated(body({ description: `<script>${'x'.repeat(10_001)}` })),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      send(controller, body({ description: '<script>alert(1)</script>' }), req),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.METADATA_INVALID' },
    });
    expect(created).toHaveLength(0);
  });

  it('BP-BLUEPRINT-0632-AC-001: Set material type video with both an object and an external resource, or neither', async () => {
    const { controller, created, req } = joined();
    for (const over of [
      {
        material_type: 'video',
        file_url: '55555555-5555-4555-8555-555555555555',
      },
      { material_type: 'video', external_url: undefined },
    ]) {
      await expect(send(controller, body(over), req)).rejects.toMatchObject({
        response: { code: 'LMS.MATERIAL.SOURCE_CONFLICT' },
      });
    }
    expect(created).toHaveLength(0);
    await expect(
      send(controller, body({ material_type: 'video' }), req),
    ).resolves.toMatchObject({ source_kind: 'external' });
  });
});
