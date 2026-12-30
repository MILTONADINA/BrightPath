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
  Injectable,
  ValidationPipe,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import request = require('supertest');
import { AuditService } from '../audit/audit.service';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  evaluateSupportClaim,
  type OfflineRecoveryEvidenceCohort,
  type OfflineRecoveryPolicyInput,
} from '../common/graph-offline-recovery-policy-helper';
import {
  OfflineRecoveryAdmissionGuard,
  offlineRecoveryUnavailable,
} from '../offline/offline-recovery.helper';
import {
  OFFLINE_RECOVERY_ROUTES,
  admittedOfflineRecoveryRoutes,
} from '../offline/offline-recovery-routes.helper';
import { PrismaService } from '../prisma/prisma.service';
import { SyncController } from './sync.controller';
import { SyncUpsertService } from './sync-upsert.service';

import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { semanticDigest } from './sync-operation-digest.helper';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import { captureGrantStore } from '../attendance/attendance-capture-grant.spec-helper';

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
  'x-brightpath-replay'?: Record<string, unknown>;
};

const LEGACY_RECORD_UNION = {
  oneOf: [
    { $ref: '#/components/schemas/SyncPushAttendanceDto' },
    { $ref: '#/components/schemas/SyncPushGradeDto' },
    { $ref: '#/components/schemas/SyncPushSecurityRoundDto' },
  ],
};
const bodyOf = (schema: unknown) => ({
  required: true,
  content: { 'application/json': { schema } },
});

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

describe('generated sync client contract', () => {
  let app: INestApplication;
  let tx: Record<string, any>;

  beforeAll(async () => {
    // FR-002: the caller holds the BP-ATTENDANCE-CAPTURE-001 teacher grant in
    // the class's school and is its homeroom teacher (a role label alone no
    // longer admits a capture).
    const prisma = withOperationDefaults({
      ...captureGrantStore([
        { principal: 'user-1', organizationId: 'organization-1' },
      ]),
      ...{
        // FR-011 archive gate: no lifecycle transition => tenant not archived.
        tenant_lifecycle_transitions: {
          findFirst: jest.fn().mockResolvedValue(null),
        },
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
            class_teacher_id: 'staff-user-1',
            organization_id: 'organization-1',
          }),
        },
        staff: {
          findFirst: jest.fn().mockResolvedValue({ id: 'staff-user-1' }),
        },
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
      // Feature 28 admission is proved in the describe blocks below; this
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
    for (const path of ['/api/v1/sync/intents', '/api/v1/sync/intents/batch']) {
      // Feature 56: the intent routes publish their per-operation replay
      // declaration keyed by the record's operation_id.
      expect(document.paths[path].post?.['x-brightpath-replay']).toMatchObject({
        dispatch_body_field: 'operation_id',
        undeclared_value: 'REFUSED',
      });
    }
    expect(document.paths['/api/v1/sync/intents'].post?.requestBody).toEqual(
      expectedBody,
    );
    // The generic table envelope publishes no body; the legacy, profile-denied
    // record routes keep their table union (no clinic_visits) until Flutter
    // migrates.
    expect(
      document.paths['/api/v1/sync/{table}'].post?.requestBody,
    ).toBeUndefined();
    for (const operation of [
      document.paths['/api/v1/sync/record/{table}'].post,
      document.paths['/api/v1/sync/record/{table}/{id}'].patch,
    ]) {
      expect(operation?.requestBody).toEqual(bodyOf(LEGACY_RECORD_UNION));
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

  it('accepts a generated attendance operation and persists its tenant-scoped row', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/sync/intents')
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
  it('answers a generic table envelope with the registered disabled-operation response and writes nothing (FR-008)', async () => {
    tx.attendance_records.create.mockClear();
    const response = await request(app.getHttpServer())
      .post('/api/v1/sync/attendance_records')
      .send(BODY);

    expect(response.status).toBe(404);
    expect(JSON.stringify(response.body)).toContain(
      'RELEASE.OPERATION.DISABLED',
    );
    expect(JSON.stringify(response.body)).not.toContain(
      'SYNC.ENVELOPE.REFUSED',
    );
    expect(tx.attendance_records.create).not.toHaveBeenCalled();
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

// ---------------------------------------------------------------------------
// Feature 28 D3 primitive (features/anchors/BPA-OFFLINE-RECOVERY.json).
// Synthetic Kenyan primary-day cohort fixture; no real cohort exists until
// LB-04-FACTS. OP-X here is sync.replay, admitted only for the Kenyan key.

const F28_NOW = new Date('2026-11-10T08:00:00.000Z');
const F28_PROFILE = 'FIXTURE_KE_PRIMARY_DAY_V1';
const F28_COHORT: OfflineRecoveryEvidenceCohort = {
  cohortId: 'cohort-ke-primary-day-fixture',
  countryCode: 'KE',
  institutionType: 'primary_day',
  recruitment: 'synthetic fixture school',
  setting: 'primary day school',
  device: 'low-end Android fixture',
  language: 'English',
  limitations: 'synthetic; not a production cohort',
};

function f28KenyaInput(): OfflineRecoveryPolicyInput {
  const verdict = evaluateSupportClaim(
    {
      profileId: F28_PROFILE,
      countryCode: 'KE',
      institutionType: 'primary_day',
      operations: ['offline.preload', 'sync.replay'],
      evidenceCohortId: F28_COHORT.cohortId,
    },
    [F28_COHORT],
    new Date('2026-11-01T00:00:00.000Z'),
    3,
    F28_NOW,
  );
  if (!verdict.accepted) throw new Error('fixture claim must be accepted');
  return {
    version: 1,
    profileId: F28_PROFILE,
    activating: true,
    profileGeneration: 3,
    tuples: verdict.tuples,
    cohorts: [F28_COHORT],
  };
}

@Injectable()
class KenyaOnlyAdmissionGuard extends OfflineRecoveryAdmissionGuard {
  protected policyInput(): OfflineRecoveryPolicyInput {
    return f28KenyaInput();
  }
}

describe('feature 28 generated operation projection', () => {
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
            // Ugandan tenant, one primary-day leaf school.
            tenants: {
              findUnique: jest.fn().mockResolvedValue({ country_code: 'UG' }),
            },
            user_roles: {
              findMany: jest
                .fn()
                .mockResolvedValue([
                  { role: 'admin', organization_id: 'org-ug' },
                ]),
            },
            schools: {
              findMany: jest
                .fn()
                .mockResolvedValue([
                  { organization_id: 'org-ug', type: 'primary_day' },
                ]),
            },
          },
        },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.user = { sub: 'user-ug', tenant_id: 'tenant-ug' };
          req.userRoles = ['admin'];
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(OfflineRecoveryAdmissionGuard)
      .useClass(KenyaOnlyAdmissionGuard)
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

  it("primitive: BP-COUNTRY-PROFILE-EVIDENCE-AC-002: A search/deep link/generated SDK cannot expose an unsupported country's operation", async () => {
    // The route catalogue is bound to the real published (generated-client)
    // operations: every catalogued route exists, and every published
    // offline-recovery operation is catalogued.
    const document = JSON.parse(
      readFileSync(resolve(process.cwd(), 'openapi.json'), 'utf8'),
    ) as { paths: Record<string, Record<string, unknown>> };
    for (const route of OFFLINE_RECOVERY_ROUTES) {
      expect(document.paths[route.path]?.[route.method]).toBeDefined();
    }
    const catalogued = new Set(
      OFFLINE_RECOVERY_ROUTES.map((r) => `${r.method} ${r.path}`),
    );
    const published = Object.entries(document.paths)
      .filter(
        ([path]) =>
          /^\/api\/v1\/(sync|offline|lms\/offline)\//.test(path) &&
          !path.startsWith('/api/v1/offline/recovery/'),
      )
      .flatMap(([path, ops]) =>
        Object.keys(ops)
          .filter((m) => ['get', 'post', 'patch', 'delete'].includes(m))
          .map((m) => `${m} ${path}`),
      );
    expect(published.length).toBeGreaterThan(0);
    for (const operation of published) {
      expect(catalogued.has(operation)).toBe(true);
    }

    // Projection of the generated operation list: an unsupported country or
    // variant lists no offline-recovery route at all; the Kenyan key lists
    // exactly its admitted ones; FIRST_SCHOOL_PORTAL_V1 lists none.
    const input = f28KenyaInput();
    const key = (countryCode: string, institutionType: string) => ({
      countryCode,
      institutionType,
      profileId: F28_PROFILE,
    });
    expect(
      admittedOfflineRecoveryRoutes([key('UG', 'primary_day')], F28_NOW, input),
    ).toEqual([]);
    expect(
      admittedOfflineRecoveryRoutes([key('KE', 'university')], F28_NOW, input),
    ).toEqual([]);
    expect(
      admittedOfflineRecoveryRoutes(
        [key('KE', 'primary_day'), key('UG', 'primary_day')],
        F28_NOW,
        input,
      ),
    ).toEqual([]);
    expect(
      new Set(
        admittedOfflineRecoveryRoutes(
          [key('KE', 'primary_day')],
          F28_NOW,
          input,
        ).map((r) => r.operation),
      ),
    ).toEqual(new Set(['offline.preload', 'sync.replay']));
    expect(
      admittedOfflineRecoveryRoutes([key('KE', 'primary_day')], F28_NOW),
    ).toEqual([]);

    // Deep link: the generated replay call for a Ugandan school answers the
    // typed unavailable outcome, byte-identical to an unknown operation, with
    // a Kenyan country header and locale ignored, before any domain write.
    const response = await request(app.getHttpServer())
      .post('/api/v1/sync/attendance_records')
      .set('X-Country', 'KE')
      .set('Accept-Language', 'sw-KE')
      .send(BODY);
    expect(response.status).toBe(404);
    expect(response.body).toEqual(offlineRecoveryUnavailable().getResponse());
    expect(JSON.stringify(response.body)).not.toContain(F28_PROFILE);
    expect(JSON.stringify(response.body)).not.toContain('KE');
    expect(create).not.toHaveBeenCalled();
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
        {
          status: 200,
          contentType: 'text/html',
          body: '<html/>',
          byteLength: 7,
        },
        1024,
      ).kind,
    ).toBe('non_json');
  });
});
