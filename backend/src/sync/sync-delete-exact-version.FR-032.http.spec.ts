/**
 * Feature 57 FR-032 (features/feature-57-api-sync.md), ledger BM-246: a sync
 * delete of an existing record proceeds only when its base is the exact stored
 * version, on DELETE /sync/record/:table/:id, on a POST /sync/intents delete
 * and (ledger BM-251) when a retained delete conflict is applied on
 * POST /sync/conflicts/:conflictId/resolution.
 *
 * Real routes, pipe, error filter, RolesGuard, delete authorization and
 * services. SupabaseGuard is stubbed only to say who is signed in and the
 * offline release gates are opened. The admitted holder is a role-label case
 * (a teacher role row); the capture grant is a test store.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import {
  capturingTeacher,
  ORGANIZATION_1_TEACHER_CAPTURE,
} from '../attendance/attendance-capture-grant.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { asPrisma, matches } from '../common/testing/in-memory-where';
import { requestSnapshotPrisma } from '../common/testing/request-snapshot-prisma.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { OfflineRecoveryAdmissionGuard } from '../offline/offline-recovery.helper';
import { PrismaService } from '../prisma/prisma.service';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncConflictReadController } from './sync-conflict-read.controller';
import { SyncConflictReadService } from './sync-conflict-read.service';
import { SyncConflictResolutionService } from './sync-conflict-resolution.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { semanticDigest } from './sync-operation-digest.helper';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationService } from './sync-operation.service';
import { SyncRecordController } from './sync-record.controller';
import { SyncUpsertService } from './sync-upsert.service';

jest.mock('./sync-offline-admission.helper', () => ({
  ...jest.requireActual('./sync-offline-admission.helper'),
  assertSyncReplayAdmitted: jest.fn(),
}));

type Row = Record<string, unknown>;

const id = (n: number) =>
  `a0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TENANT = id(100);
const USER = id(101);
const SCHOOL = 'organization-1';
const ID = { record: id(1), class: id(3) };
const SERVER = new Date('2026-06-03T10:00:00.000Z');
const CURRENT = SERVER.toISOString();

/** Bases that are not the stored version and already refused before BM-246. */
const ALREADY_REFUSED = [
  ['no base', undefined],
  ['an older base', '2026-06-03T09:00:00.000Z'],
] as const;
/** Bases that pass the pipe and were read as current before BM-246. */
const NOT_THE_STORED_VERSION = [
  ['a later base', '2026-06-03T11:00:00.000Z'],
  ['an ISO week-date base', '2026-W23-3'],
] as const;

function world() {
  const registers: Row[] = [
    {
      id: ID.record,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      class_id: ID.class,
      date: new Date('2026-06-02'),
      status: 'draft',
      updated_at: SERVER,
      attendance_entries: [],
      classes: { organization_id: SCHOOL },
    },
  ];
  const conflicts: Row[] = [];
  const resolutions: Row[] = [];
  const first = (rows: Row[]) =>
    jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(rows.find((row) => matches(row, where)) ?? null),
    );
  // The guard reads tenant status from the snapshot double, not the store's.
  const { tenants: _zone, ...capture } = capturingTeacher(
    ORGANIZATION_1_TEACHER_CAPTURE,
  );
  const db = withOperationDefaults(
    {
      ...capture,
      attendance_records: { findFirst: first(registers) },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          id: ID.class,
          class_teacher_id: USER,
          organization_id: SCHOOL,
        }),
      },
      tenant_lifecycle_transitions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      sync_conflicts: {
        findFirst: first(conflicts),
        findFirstOrThrow: first(conflicts),
        createMany: jest.fn(({ data }: { data: Row[] }) => {
          conflicts.push(...data.map((row) => ({ id: id(5000), ...row })));
          return Promise.resolve({ count: data.length });
        }),
      },
      sync_conflict_resolutions: {
        findFirst: first(resolutions),
        count: jest.fn(() => Promise.resolve(resolutions.length)),
        create: jest.fn(({ data }: { data: Row }) => {
          const row = { ...data, created_at: SERVER };
          resolutions.push(row);
          return Promise.resolve(row);
        }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    },
    [{ role: 'teacher', organization_id: SCHOOL }],
  );
  const models = requestSnapshotPrisma(TENANT, {
    ...db,
    organizations: {
      ...(db.organizations as object),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $queryRaw: jest.fn().mockResolvedValue([]),
    // The only raw write on these paths: the register DELETE.
    $executeRaw: jest.fn(() => Promise.resolve(registers.splice(0).length)),
  });
  models.profiles = {
    ...(models.profiles as Row),
    findFirst: jest.fn().mockResolvedValue({ organization_id: SCHOOL }),
  };
  models.tenants = {
    findUnique: jest.fn().mockResolvedValue({
      status: 'active',
      is_active: true,
      subscription_status: 'active',
      timezone: 'UTC',
    }),
  };
  models.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
    work(models),
  );
  return { prisma: asPrisma(models), registers, conflicts, resolutions };
}

let app: INestApplication | undefined;
afterEach(async () => app?.close());

async function serve(w: ReturnType<typeof world>) {
  const audit = { log: jest.fn() };
  const helper = new SyncHelperService(w.prisma);
  const upsert = new SyncUpsertService(w.prisma, audit as never);
  const deletes = new SyncDeleteAuthzService(w.prisma);
  const moduleRef = await Test.createTestingModule({
    controllers: [
      SyncOperationController,
      SyncRecordController,
      SyncConflictReadController,
    ],
    providers: [
      { provide: SyncConflictReadService, useValue: {} },
      {
        provide: SyncConflictResolutionService,
        useValue: new SyncConflictResolutionService(
          w.prisma,
          helper,
          upsert,
          deletes,
        ),
      },
      { provide: PrismaService, useValue: w.prisma },
      { provide: SyncHelperService, useValue: helper },
      { provide: SyncUpsertService, useValue: upsert },
      { provide: SyncDeleteAuthzService, useValue: deletes },
      {
        provide: SyncOperationService,
        useValue: new SyncOperationService(helper, upsert, deletes, w.prisma),
      },
      { provide: SyncOperationBatchService, useValue: {} },
      { provide: SyncOperationStatusService, useValue: {} },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest();
        req.user = { sub: USER, tenant_id: TENANT };
        return true;
      },
    })
    .overrideGuard(OfflineRecoveryAdmissionGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = moduleRef.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  return request(app.getHttpServer());
}

async function removeRecord(w: ReturnType<typeof world>, base?: string) {
  const http = await serve(w);
  return http
    .delete(`/sync/record/attendance_records/${ID.record}`)
    .query(base === undefined ? {} : { _base_updated_at: base });
}

async function removeIntent(w: ReturnType<typeof world>, base?: string) {
  const http = await serve(w);
  return http.post('/sync/intents').send({
    operation_id: 'attendance_records.delete',
    intent_id: id(600),
    idempotency_key: 'intent-delete-version-1',
    semantic_digest: semanticDigest('attendance_records.delete', ID.record, {}),
    sequence: 1,
    dependencies: [],
    record_id: ID.record,
    ...(base === undefined ? {} : { base_version: base }),
  });
}

describe('FR-032 DELETE /sync/record: the exact stored version', () => {
  it.each([...ALREADY_REFUSED, ...NOT_THE_STORED_VERSION])(
    '%s: 409 conflict with the server version, record kept',
    async (_name, base) => {
      const w = world();

      const res = await removeRecord(w, base);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('SYNC.CONFLICT');
      expect(res.body.error.details).toMatchObject({
        conflict_id: id(5000),
        server_id: ID.record,
        server_updated_at: CURRENT,
      });
      expect(w.registers).toHaveLength(1);
    },
  );

  it('an unparseable base stops at the pipe, record kept', async () => {
    const w = world();

    const res = await removeRecord(w, 'yesterday');

    expect(res.status).toBe(400);
    expect(w.registers).toHaveLength(1);
  });

  it('the stored version deletes', async () => {
    const w = world();

    const res = await removeRecord(w, CURRENT);

    expect(res.status).toBe(200);
    expect(w.registers).toEqual([]);
  });
});

describe('FR-032 POST /sync/intents delete: the exact stored version', () => {
  it('no base: SYNC.BASE_VERSION.REQUIRED, record kept', async () => {
    const w = world();

    const res = await removeIntent(w);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('SYNC.BASE_VERSION.REQUIRED');
    expect(res.body.error.details).toMatchObject({
      server_id: ID.record,
      server_updated_at: CURRENT,
    });
    expect(w.registers).toHaveLength(1);
  });

  it.each([ALREADY_REFUSED[1], ...NOT_THE_STORED_VERSION])(
    '%s: 409 conflict with the server version, record kept',
    async (_name, base) => {
      const w = world();

      const res = await removeIntent(w, base);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('SYNC.CONFLICT');
      expect(res.body.error.details).toMatchObject({
        conflict_id: id(5000),
        server_updated_at: CURRENT,
      });
      expect(w.registers).toHaveLength(1);
    },
  );

  it('an unparseable base stops at the pipe, record kept', async () => {
    const w = world();

    const res = await removeIntent(w, 'yesterday');

    expect(res.status).toBe(400);
    expect(w.registers).toHaveLength(1);
  });

  it('the stored version deletes', async () => {
    const w = world();

    const res = await removeIntent(w, CURRENT);

    expect(res.status).toBe(201);
    expect(w.registers).toEqual([]);
  });
});

describe('FR-032 applying a retained delete conflict: the exact stored version', () => {
  /** Files the conflict through the real DELETE route, on an older base. */
  async function fileDeleteConflict(w: ReturnType<typeof world>) {
    const http = await serve(w);
    const refused = await http
      .delete(`/sync/record/attendance_records/${ID.record}`)
      .query({ _base_updated_at: ALREADY_REFUSED[1][1] });
    expect(refused.status).toBe(409);
    const conflictId = refused.body.error.details.conflict_id as string;
    return () =>
      http.post(`/sync/conflicts/${conflictId}/resolution`).send({
        resolution_version: 1,
        action: 'APPLY_AUTHORED',
        intent_id: id(700),
        idempotency_key: 'resolution-delete-version-1',
      });
  }

  it.each([
    ['a record changed since', new Date('2026-06-03T11:00:00.000Z')],
    ['a record with an earlier version', new Date('2026-06-03T09:30:00.000Z')],
  ])('%s: 409 conflict, record kept, nothing appended', async (_name, now) => {
    const w = world();
    const apply = await fileDeleteConflict(w);
    w.registers[0].updated_at = now;

    const res = await apply();

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SYNC.CONFLICT');
    expect(res.body.error.details).toMatchObject({
      server_id: ID.record,
      server_updated_at: now.toISOString(),
    });
    expect(w.registers).toHaveLength(1);
    expect(w.resolutions).toEqual([]);
  });

  it('no retained server version: 409 conflict, record kept', async () => {
    const w = world();
    const apply = await fileDeleteConflict(w);
    w.conflicts[0].server_updated_at = null;

    const res = await apply();

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SYNC.CONFLICT');
    expect(w.registers).toHaveLength(1);
    expect(w.resolutions).toEqual([]);
  });

  it('the retained version still stored: deletes and appends', async () => {
    const w = world();
    const apply = await fileDeleteConflict(w);

    const res = await apply();

    expect(res.status).toBe(201);
    expect(w.registers).toEqual([]);
    expect(w.resolutions).toHaveLength(1);
  });
});
