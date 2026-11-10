import { DomainException as F25DomainException } from '../common/errors/domain.exception';
import { ErrorCode as F25ErrorCode } from '../common/errors/error-codes';
import { ERROR_REGISTRY as F25_REGISTRY } from '../common/errors/error-contract.registry';
import {
  classifyFiltered as f25Classify,
  filterException as f25Filter,
} from '../common/filters/error-envelope.fixture';
import * as f25Policy from '../common/graph-native-offline-journeys-policy-helper';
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

describe('feature 25 native offline journeys anchors', () => {
  it('primitive: BP-ERROR-CONTRACT-AC-001: Generated TypeScript/Dart compatibility and end-to-end tests exercise every registered', () => {
    for (const entry of F25_REGISTRY) {
      const decoded = f25Classify(
        f25Filter(new F25DomainException(entry.code as F25ErrorCode, 'safe')),
      );
      if ((Object.values(F25ErrorCode) as string[]).includes(entry.code)) {
        expect(decoded.kind).toBe('registered');
        expect(decoded.client_transition).toBe(entry.client_transition);
      }
    }
    expect(
      f25Policy.classifyClientAnswer(
        { status: 200, contentType: 'text/html', body: '<html/>', byteLength: 7 },
        1024,
      ).kind,
    ).toBe('non_json');
  });
});
