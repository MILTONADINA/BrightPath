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
import { PrismaService } from '../prisma/prisma.service';
import { SyncController } from './sync.controller';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncUpsertService } from './sync-upsert.service';
import { semanticDigest } from './sync-operation-digest.helper';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';

const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const BODY = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
  notes: 'Generated-client replay',
};
const OPERATION = {
  operation_id: 'attendance_records.upsert',
  intent_id: '33333333-3333-4333-8333-333333333333',
  idempotency_key: 'intent-attendance-0001',
  semantic_digest: semanticDigest('attendance_records.upsert', RECORD_ID, BODY),
  sequence: 1,
  dependencies: [],
  record_id: RECORD_ID,
  payload: BODY,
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
    const prisma = withOperationDefaults({
      attendance_records: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: RECORD_ID,
          updated_at: new Date('2026-08-15T10:00:00.000Z'),
        }),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          id: CLASS_ID,
          class_teacher_id: null,
          organization_id: 'organization-1',
        }),
      },
    });
    tx = prisma as unknown as Record<string, any>;
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [SyncOperationController, SyncController],
      providers: [
        SyncUpsertService,
        SyncOperationService,
        SyncOperationBatchService,
        SyncOperationStatusService,
        { provide: SyncHelperService, useValue: {} },
        {
          provide: SyncDeleteAuthzService,
          useValue: { assertCanDelete: jest.fn() },
        },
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

  it('publishes the generated operation record as the sync write body', () => {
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
          schema: { $ref: '#/components/schemas/SyncOperationRecordDto' },
        },
      },
    };
    expect(document.paths['/api/v1/sync/operations'].post?.requestBody).toEqual(
      expectedBody,
    );
    // The generic table envelope and the record routes are no longer published.
    expect(document.paths['/api/v1/sync/record/{table}']).toBeUndefined();
    expect(document.paths['/api/v1/sync/record/{table}/{id}']).toBeUndefined();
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

  it('accepts a generated attendance operation and persists its tenant-scoped row', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/sync/operations')
      .send(OPERATION);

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

  // FR-008 / FR-019: a generic table envelope, and a replay of one, is refused
  // before any body is read or any row is written.
  it('refuses a generic table envelope with a typed error and writes nothing (FR-008)', async () => {
    tx.attendance_records.create.mockClear();
    const response = await request(app.getHttpServer())
      .post('/api/v1/sync/attendance_records')
      .send(BODY);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: 'SYNC.ENVELOPE.REFUSED' });
    expect(tx.attendance_records.create).not.toHaveBeenCalled();
  });
});
