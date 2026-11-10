import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import request = require('supertest');
import { AuditService } from '../audit/audit.service';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { OfflineRecoveryAdmissionGuard } from '../offline/offline-recovery.helper';
import { PrismaService } from '../prisma/prisma.service';
import { SyncController } from './sync.controller';
import { SyncUpsertService } from './sync-upsert.service';

const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const BODY = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
  notes: 'Generated-client replay',
};

type OpenApiOperation = {
  requestBody?: {
    required?: boolean;
    content?: Record<string, { schema?: unknown }>;
  };
};

describe('generated sync client contract', () => {
  let app: INestApplication;
  let tx: Record<string, any>;

  beforeAll(async () => {
    tx = {
      attendance_records: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: RECORD_ID,
          updated_at: new Date('2026-08-15T10:00:00.000Z'),
        }),
      },
    };
    const prisma = {
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          id: CLASS_ID,
          class_teacher_id: null,
          organization_id: 'organization-1',
        }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      $transaction: jest.fn((callback: (client: unknown) => unknown) =>
        callback(tx),
      ),
    };
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [SyncController],
      providers: [
        SyncUpsertService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.user = { sub: 'user-1', tenant_id: 'tenant-1' };
          req.userRoles = ['admin'];
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      // Feature 28 admission is proved in the describe block below; this
      // block proves the generated body contract for an admitted route.
      .overrideGuard(OfflineRecoveryAdmissionGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => app.close());

  it('publishes all dynamic bodies as the exact per-table DTO union', () => {
    const document = JSON.parse(
      readFileSync(resolve(process.cwd(), 'openapi.json'), 'utf8'),
    ) as {
      paths: Record<
        string,
        { post?: OpenApiOperation; patch?: OpenApiOperation }
      >;
      components: {
        schemas: Record<
          string,
          { required?: string[]; properties?: Record<string, unknown> }
        >;
      };
    };
    const expectedBody = {
      required: true,
      content: {
        'application/json': {
          schema: {
            oneOf: [
              { $ref: '#/components/schemas/SyncPushAttendanceDto' },
              { $ref: '#/components/schemas/SyncPushGradeDto' },
              { $ref: '#/components/schemas/SyncPushClinicVisitDto' },
              { $ref: '#/components/schemas/SyncPushSecurityRoundDto' },
            ],
          },
        },
      },
    };
    const operations = [
      document.paths['/api/v1/sync/{table}'].post,
      document.paths['/api/v1/sync/record/{table}'].post,
      document.paths['/api/v1/sync/record/{table}/{id}'].patch,
    ];
    for (const operation of operations) {
      expect(operation?.requestBody).toEqual(expectedBody);
    }
    expect(
      document.components.schemas.SyncPushRecordDto.properties,
    ).toHaveProperty('id');
    expect(
      document.components.schemas.SyncPushRecordDto.properties,
    ).not.toHaveProperty('tenant_id');
    expect(document.components.schemas.SyncPushAttendanceDto.required).toEqual([
      'id',
      'class_id',
      'date',
    ]);
    expect(document.components.schemas.SyncPushGradeDto.required).toEqual([
      'id',
      'student_id',
      'subject_id',
      'assessment_id',
      'class_section_id',
      'term_id',
      'marks_obtained',
      'max_marks',
    ]);
  });

  it('accepts the generated attendance body and persists its tenant-scoped row', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/sync/attendance_records')
      .send(BODY);

    if (response.status !== 201) {
      throw new Error(`sync rejected: ${JSON.stringify(response.body)}`);
    }
    expect(response.body).toEqual({
      success: true,
      id: RECORD_ID,
      server_updated_at: '2026-08-15T10:00:00.000Z',
      created: true,
    });
    expect(tx.attendance_records.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        ...BODY,
        date: new Date('2026-08-15'),
        tenant_id: 'tenant-1',
        marked_by: 'user-1',
        marked_at: expect.any(Date),
        updated_at: expect.any(Date),
      }),
    });
  });
});

describe('FR-003 generated sync replay under FIRST_SCHOOL_PORTAL_V1', () => {
  let app: INestApplication;
  const create = jest.fn();

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [SyncController],
      providers: [
        SyncUpsertService,
        {
          provide: PrismaService,
          useValue: {
            $transaction: jest.fn(),
            attendance_records: { create },
          },
        },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.user = { sub: 'user-1', tenant_id: 'tenant-1' };
          req.userRoles = ['admin'];
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers the typed unavailable outcome before any domain read, ignoring a country header', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/sync/attendance_records')
      .set('X-Country', 'KE')
      .set('Accept-Language', 'sw-KE')
      .send(BODY);

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      code: 'RELEASE.OPERATION.DISABLED',
      message: 'This operation is not available.',
      details: null,
    });
    expect(create).not.toHaveBeenCalled();
  });
});
