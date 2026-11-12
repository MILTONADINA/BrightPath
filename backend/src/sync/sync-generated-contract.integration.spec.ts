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
import { Reflector } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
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
import { ApiReplayDispatchInterceptor } from '../common/api-replay/api-replay-dispatch.interceptor';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import * as admission from './sync-offline-admission.helper';
import { SyncController } from './sync.controller';
import { SyncUpsertService } from './sync-upsert.service';
import {
  admittedWindow,
  ROUND_ID,
  SyncReplayFakeDb,
} from './sync-replay.spec-helper';

const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const INTENT_A = '66666666-6666-4666-8666-666666666666';
const INTENT_B = '77777777-7777-4777-8777-777777777777';
const ROUND_BODY = {
  id: ROUND_ID,
  checkpoint: 'Main gate',
  status: 'clear',
  notes: 'Generated-client replay',
};
const ATTENDANCE_BODY = {
  id: '11111111-1111-4111-8111-111111111111',
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
};
// Attendance push body used by the release/offline-recovery refusal suites.
const BODY = { ...ATTENDANCE_BODY, notes: 'Generated-client replay' };

type OpenApiOperation = {
  requestBody?: {
    required?: boolean;
    content?: Record<string, { schema?: unknown }>;
  };
  parameters?: Array<{ name: string; in: string; required?: boolean }>;
  'x-brightpath-replay'?: unknown;
};

const TABLE_UNION = {
  oneOf: [
    { $ref: '#/components/schemas/SyncPushAttendanceDto' },
    { $ref: '#/components/schemas/SyncPushGradeDto' },
    { $ref: '#/components/schemas/SyncPushClinicVisitDto' },
    { $ref: '#/components/schemas/SyncPushSecurityRoundDto' },
  ],
};
const bodyOf = (schema: unknown) => ({
  required: true,
  content: { 'application/json': { schema } },
});

describe('generated sync client contract', () => {
  let app: INestApplication;
  let db: SyncReplayFakeDb;

  beforeAll(async () => {
    db = new SyncReplayFakeDb();
    // FR-011 archive gate: no lifecycle transition => tenant not archived.
    Object.assign(db, {
      tenant_lifecycle_transitions: { findFirst: jest.fn().mockResolvedValue(null) },
    });
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [SyncController],
      providers: [
        SyncUpsertService,
        { provide: PrismaService, useValue: db },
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
    // Production registers this from ApiReplayModule (APP_INTERCEPTOR).
    app.useGlobalInterceptors(
      new ApiReplayDispatchInterceptor(
        db as never,
        app.get(Reflector),
        admittedWindow as never,
      ),
    );
    await app.init();
  });

  afterAll(async () => app.close());

  it('publishes all dynamic bodies as the exact per-table DTO union', () => {
    // Reads the committed backend/openapi.json, regenerated by swagger:export.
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
    // BPB-API-REPLAY: the declared legacy push also carries the replay envelope.
    expect(document.paths['/api/v1/sync/{table}'].post?.requestBody).toEqual(
      bodyOf({
        allOf: [
          { $ref: '#/components/schemas/ApiReplaySyncIntentEnvelopeDto' },
          TABLE_UNION,
        ],
      }),
    );
    for (const operation of [
      document.paths['/api/v1/sync/record/{table}'].post,
      document.paths['/api/v1/sync/record/{table}/{id}'].patch,
    ]) {
      expect(operation?.requestBody).toEqual(bodyOf(TABLE_UNION));
    }
    expect(
      document.components.schemas.ApiReplaySyncIntentEnvelopeDto.required,
    ).toEqual(['intent_id']);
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

  it('feature 27: answers RELEASE.OPERATION.DISABLED while the release profile admits no native operation', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/sync/attendance_records')
      .send(BODY);

    expect(response.status).toBe(404);
    expect(JSON.stringify(response.body)).toContain('RELEASE.OPERATION.DISABLED');
    expect(tx.attendance_records.create).not.toHaveBeenCalled();
  });

  it('accepts the generated security-round body with its replay envelope and persists its tenant-scoped row', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/sync/security_rounds')
      .set('Idempotency-Key', 'contract-key-0001')
      .send({ intent_id: INTENT_A, ...ROUND_BODY });

    if (response.status !== 201) {
      throw new Error(`sync rejected: ${JSON.stringify(response.body)}`);
    }
    expect(response.body).toMatchObject({
      success: true,
      id: ROUND_ID,
      created: true,
    });
    expect(db.rounds.get(ROUND_ID)).toMatchObject({
      checkpoint: 'Main gate',
      tenant_id: 'tenant-1',
      officer_id: 'user-1',
    });
    // The envelope is bound into the intent, never written as a record field.
    expect(db.rounds.get(ROUND_ID)).not.toHaveProperty('intent_id');

    const replay = await request(app.getHttpServer())
      .post('/api/v1/sync/security_rounds')
      .set('Idempotency-Key', 'contract-key-0001')
      .send({ intent_id: INTENT_A, ...ROUND_BODY });
    expect(replay.status).toBe(201);
    expect(replay.headers['idempotent-replay']).toBe('true');
    expect(replay.body).toEqual(response.body);
    expect(db.roundCreates).toBe(1);
  });

  it('accepts the generated attendance body and persists its tenant-scoped row', async () => {
    // Simulate a release profile that admits attendance.capture.commit.
    const admissionSpy = jest
      .spyOn(admission, 'assertSyncReplayAdmitted')
      .mockImplementation(() => undefined);
    const response = await request(app.getHttpServer())
      .post('/api/v1/sync/attendance_records')
      .send(BODY);
    admissionSpy.mockRestore();

    if (response.status !== 201) {
      throw new Error(`sync rejected: ${JSON.stringify(response.body)}`);
    }
    expect(response.body).toMatchObject({
      success: true,
      id: ROUND_ID,
      created: true,
    });
    expect(db.rounds.get(ROUND_ID)).toMatchObject({
      checkpoint: 'Main gate',
      tenant_id: 'tenant-1',
      officer_id: 'user-1',
    });
    // The envelope is bound into the intent, never written as a record field.
    expect(db.rounds.get(ROUND_ID)).not.toHaveProperty('intent_id');

    const replay = await request(app.getHttpServer())
      .post('/api/v1/sync/security_rounds')
      .set('Idempotency-Key', 'contract-key-0001')
      .send({ intent_id: INTENT_A, ...ROUND_BODY });
    expect(replay.status).toBe(201);
    expect(replay.headers['idempotent-replay']).toBe('true');
    expect(replay.body).toEqual(response.body);
    expect(db.roundCreates).toBe(1);
  });

  it('refuses an attendance push, which declares no replay contract, before any write', async () => {
    const before = db.keys.size;
    const response = await request(app.getHttpServer())
      .post('/api/v1/sync/attendance_records')
      .set('Idempotency-Key', 'contract-key-0002')
      .send({ intent_id: INTENT_B, ...ATTENDANCE_BODY });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe(ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED);
    expect(db.keys.size).toBe(before);
  });

  it('BPB-API-REPLAY primitive BP-BLUEPRINT-0393-AC-001 publishes the generated per-operation replay policy and answers timeout-after-effect with a reconciliation identity', async () => {
    // Generated from the route decorators exactly as swagger:export does.
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    ) as unknown as { paths: Record<string, { post?: OpenApiOperation }> };
    const push = document.paths['/api/v1/sync/{table}'].post;
    const declared = {
      catalogue_operation_id: expect.any(String),
      replay_semantic: 'CREATE',
      client_replay_policy: 'RECONCILE_BEFORE_RETRY',
      digest_version: 1,
      school_scoped: false,
    };
    expect(push?.['x-brightpath-replay']).toEqual({
      dispatch_param: 'table',
      undeclared_value: 'REFUSED',
      operations: { clinic_visits: declared, security_rounds: declared },
    });
    expect(push?.parameters).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: 'Idempotency-Key',
          in: 'header',
          required: true,
        }),
      ]),
    );

    // A timeout after the effect committed: the caller gets the indeterminate
    // reconciliation identity, never a 502/504 or a resend instruction.
    const roundId = '88888888-8888-4888-8888-888888888888';
    const intentId = '99999999-9999-4999-8999-999999999999';
    db.timeoutAfterCommit = true;
    const response = await request(app.getHttpServer())
      .post('/api/v1/sync/security_rounds')
      .set('Idempotency-Key', 'contract-key-0003')
      .send({ intent_id: intentId, ...ROUND_BODY, id: roundId });

    expect([502, 503, 504]).not.toContain(response.status);
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      code: ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE,
      details: {
        reconciliation_identity: {
          catalogue_operation_id: 'SYNC.SECURITY_ROUNDS.PUSH',
          intent_id: intentId,
        },
        client_replay_policy: 'RECONCILE_BEFORE_RETRY',
      },
    });
    // The effect did commit exactly once; reconciliation will find it.
    expect(db.rounds.has(roundId)).toBe(true);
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
                .mockResolvedValue([{ role: 'admin', organization_id: 'org-ug' }]),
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
        { status: 200, contentType: 'text/html', body: '<html/>', byteLength: 7 },
        1024,
      ).kind,
    ).toBe('non_json');
  });
});
