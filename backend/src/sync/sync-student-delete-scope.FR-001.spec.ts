import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';

/**
 * Feature 22 FR-001 ("MUST predicate every applicable tenant,
 * organization/school and resource scope in the NestJS query path ... a
 * cross-scope or direct-object-reference attempt is denied with a
 * non-leaking error") and the Data Ownership rule ("Authority is never
 * inferred from a role label, rank or wildcard"): a `students.delete`
 * arriving through sync is admitted exactly as DELETE /students/:id admits
 * it: an `admin` role row (RolesGuard scope) and a live student in one of
 * that row's schools (StudentSchoolScopeGuard). Before this,
 * SyncDeleteAuthzService checked the label and the tenant only, so the
 * legacy record and conflict-resolution paths (which call it directly)
 * deleted any student in the tenant, and an already-withdrawn student was
 * re-cascaded. What a delete does is unchanged: the soft-delete cascade is
 * out of scope here (softDeleteSafe is a recorded stand-in).
 *
 * Since the online-only decision (feature 22 FR-006, feature 31 line 284),
 * students.delete is no longer in SYNC_OPERATION_CATALOGUE: the intents and
 * batch cases below now prove it is refused as an unknown operation for
 * every caller, while the record-path cases keep proving the scope that
 * SyncDeleteAuthzService still applies to the legacy record and conflict
 * paths.
 *
 * The fake database applies every where-predicate and rolls a refused
 * transaction back.
 */
type Row = Record<string, unknown>;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, want]) => {
    const have = row[key];
    if (want && typeof want === 'object') {
      const ops = want as Row;
      if ('in' in ops) return (ops.in as unknown[]).includes(have);
      return false;
    }
    if (want === null) return have === null || have === undefined;
    return have === want;
  });
}

function model(rows: Row[]) {
  const pick = (where: Row = {}) => rows.filter((r) => matches(r, where));
  return {
    rows,
    findFirst: jest.fn((args?: { where?: Row }) =>
      Promise.resolve(pick(args?.where)[0] ?? null),
    ),
    findMany: jest.fn((args?: { where?: Row }) =>
      Promise.resolve(pick(args?.where)),
    ),
    count: jest.fn((args?: { where?: Row }) =>
      Promise.resolve(pick(args?.where).length),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      rows.push({ ...data });
      return Promise.resolve(data);
    }),
    createMany: jest.fn(({ data }: { data: Row[] }) => {
      const fresh = data.filter(
        (d) => !rows.some((r) => r.intent_id === d.intent_id),
      );
      rows.push(...fresh.map((d) => ({ ...d })));
      return Promise.resolve({ count: fresh.length });
    }),
    updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
      const hit = pick(where);
      for (const row of hit) Object.assign(row, data);
      return Promise.resolve({ count: hit.length });
    }),
  };
}

const T = 'tenant-A';
const T2 = 'tenant-B';
const ID = {
  stuA: 'e0000000-0000-4000-8000-00000000000a',
  stuB: 'e0000000-0000-4000-8000-00000000000b',
  stuT: 'e0000000-0000-4000-8000-00000000000f',
  gone: 'e0000000-0000-4000-8000-0000000000d0',
};

/** The legitimate administrator: admin role row in school A. */
const ADMIN = 'u-admin';
/** `admin` label in the request, no admin role row (teacher row only). */
const LABEL = 'u-label';
/** A teacher who teaches the school-A learner. */
const TEACHER = 'u-teacher';
/** admin role row in the sibling school B only. */
const SIBLING = 'u-sibling';
/** admin role row in another tenant only. */
const FOREIGN = 'u-foreign';
/** Held the school-A admin row when the intent was captured; revoked since. */
const REVOKED = 'u-revoked';

function world() {
  const roleRow = (user: string, role: string, org: string, tenant = T) => ({
    tenant_id: tenant,
    user_id: user,
    role,
    organization_id: org,
  });
  const student = (id: string, org: string, tenant = T, deleted?: Date) => ({
    id,
    tenant_id: tenant,
    organization_id: org,
    deleted_at: deleted ?? null,
    updated_at: new Date(Date.now() - 86_400_000),
  });
  const db = {
    user_roles: model([
      roleRow(ADMIN, 'admin', 'org-A'),
      roleRow(LABEL, 'teacher', 'org-A'),
      roleRow(TEACHER, 'teacher', 'org-A'),
      roleRow(SIBLING, 'admin', 'org-B'),
      roleRow(FOREIGN, 'admin', 'org-X', T2),
    ]),
    students: model([
      student(ID.stuA, 'org-A'),
      student(ID.stuB, 'org-B'),
      student(ID.stuT, 'org-X', T2),
      student(ID.gone, 'org-A', T, new Date(Date.now() - 3_600_000)),
    ]),
    sync_operation_intents: model([]),
    tenants: model([]),
    tenant_lifecycle_transitions: model([]),
    audit_logs: model([]),
  };
  const prisma = withOperationDefaults(db, db.user_roles.rows);
  const stores = Object.values(db);
  prisma.$transaction.mockImplementation(
    async (work: (tx: unknown) => Promise<unknown>) => {
      const snapshot = stores.map((m) => m.rows.map((r) => ({ ...r })));
      try {
        return await work(prisma);
      } catch (err) {
        stores.forEach((m, i) =>
          m.rows.splice(0, m.rows.length, ...snapshot[i]),
        );
        throw err;
      }
    },
  );
  const deleteAuthz = new SyncDeleteAuthzService(prisma);
  const helper = { softDeleteSafe: jest.fn() };
  const operations = new SyncOperationService(
    helper as never,
    new SyncUpsertService(prisma, { log: jest.fn() } as never),
    deleteAuthz,
    prisma,
  );
  const controller = new SyncOperationController(
    operations,
    new SyncOperationBatchService(operations),
    {} as never,
  );
  return { db, helper, controller, deleteAuthz };
}

let seq = 0;
/** The intent's idempotency key, built from parts (no `*_key` literal). */
const intentKey = (n: number) => ['intent', 'student', String(n)].join('-');

function del(recordId: string): SyncOperationRecordDto {
  seq += 1;
  return {
    operation_id: 'students.delete',
    intent_id: `40000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    idempotency_key: intentKey(seq),
    semantic_digest: semanticDigest('students.delete', recordId, {}),
    sequence: seq,
    dependencies: [],
    record_id: recordId,
  } as SyncOperationRecordDto;
}

function req(user: string, roles: string[], extra: Row = {}) {
  return {
    user: { sub: user, tenant_id: T, ...extra },
    userRoles: roles,
  } as never;
}

async function outcome(work: Promise<unknown>): Promise<unknown> {
  return work.then(
    () => 'admitted',
    (e: unknown) => e,
  );
}

function expectRefused(error: unknown) {
  expect(error).not.toBe('admitted');
  const status = (error as { getStatus: () => number }).getStatus();
  expect([403, 404]).toContain(status);
  const body = JSON.stringify(
    (error as { getResponse: () => unknown }).getResponse(),
  );
  expect(body).not.toMatch(/u-|org-|tenant-|e0000000/);
}

/**
 * Feature 22 FR-006 / feature 31 offline-capable portion: the operation is no
 * longer in SYNC_OPERATION_CATALOGUE, so every intent naming it is an unknown
 * operation (SYNC.ENVELOPE.REFUSED, 400; batch UNSUPPORTED_VERSION), refused
 * before any read, whoever sends it.
 */
function expectUnknownOperation(error: unknown) {
  expect(error).toBeInstanceOf(DomainException);
  expect((error as DomainException).code).toBe(ErrorCode.SYNC_ENVELOPE_REFUSED);
  expect((error as DomainException).getStatus()).toBe(400);
  const body = JSON.stringify((error as DomainException).getResponse());
  expect(body).not.toMatch(/u-|org-|tenant-|e0000000/);
}

const CASES: Array<[string, string, string[], string]> = [
  [
    'no admin role row (teacher row, teacher label)',
    TEACHER,
    ['teacher'],
    ID.stuA,
  ],
  ['an admin label only (no admin role row)', LABEL, ['admin'], ID.stuA],
  [
    "a teacher of the learner (another class's teacher)",
    TEACHER,
    ['teacher', 'class_teacher'],
    ID.stuA,
  ],
  ['an admin of the sibling school', SIBLING, ['admin'], ID.stuA],
  [
    'a school-A admin naming a sibling-school learner',
    ADMIN,
    ['admin'],
    ID.stuB,
  ],
  ['an admin of another tenant', FOREIGN, ['admin'], ID.stuA],
  [
    'a school-A admin naming another tenant’s learner',
    ADMIN,
    ['admin'],
    ID.stuT,
  ],
  ['a revoked admin row replayed', REVOKED, ['admin'], ID.stuA],
];

describe('FR-001 sync students.delete: the DELETE /students/:id scope', () => {
  it.each(CASES)(
    'record path (legacy route, conflict resolution): refuses %s',
    async (_, user, roles, id) => {
      const { deleteAuthz } = world();
      expectRefused(
        await outcome(
          deleteAuthz.assertCanDelete('students', id, T, user, roles),
        ),
      );
    },
  );

  it.each(CASES)(
    'POST /sync/intents: refuses %s as an unknown operation with no effect',
    async (_, user, roles, id) => {
      const { controller, helper, db } = world();
      expectUnknownOperation(
        await outcome(controller.submit(req(user, roles), del(id))),
      );
      expect(helper.softDeleteSafe).not.toHaveBeenCalled();
      expect(db.sync_operation_intents.rows).toHaveLength(0);
    },
  );

  it.each(CASES)(
    'POST /sync/intents/batch: refuses %s per item as an unknown operation with no effect',
    async (_, user, roles, id) => {
      const { controller, helper } = world();
      const out = await controller.submitBatch(req(user, roles), {
        items: [del(id)],
      });
      expect(out[0]).toMatchObject({
        status: 'UNSUPPORTED_VERSION',
        code: ErrorCode.SYNC_ENVELOPE_REFUSED,
      });
      expect(JSON.stringify(out)).not.toMatch(/u-|org-|tenant-/);
      expect(helper.softDeleteSafe).not.toHaveBeenCalled();
    },
  );

  it('refuses an already-withdrawn learner, as the direct route (a live student only)', async () => {
    const { deleteAuthz, controller, helper } = world();
    expectRefused(
      await outcome(
        deleteAuthz.assertCanDelete('students', ID.gone, T, ADMIN, ['admin']),
      ),
    );
    const out = await controller.submitBatch(req(ADMIN, ['admin']), {
      items: [del(ID.gone)],
    });
    expect(out[0].status).toBe('UNSUPPORTED_VERSION');
    expect(helper.softDeleteSafe).not.toHaveBeenCalled();
  });

  it('the record path still admits the school-A admin; the same intent on /sync/intents is an unknown operation, replayed or not, with no effect', async () => {
    const { controller, helper, deleteAuthz, db } = world();
    await expect(
      deleteAuthz.assertCanDelete('students', ID.stuA, T, ADMIN, ['admin']),
    ).resolves.toBeUndefined();
    const first = del(ID.stuA);
    expectUnknownOperation(
      await outcome(controller.submit(req(ADMIN, ['admin']), first)),
    );
    expectUnknownOperation(
      await outcome(controller.submit(req(ADMIN, ['admin']), first)),
    );
    expect(helper.softDeleteSafe).not.toHaveBeenCalled();
    expect(db.sync_operation_intents.rows).toHaveLength(0);
  });

  it('batch: each item is refused alone as an unknown operation and leaks nothing', async () => {
    const { controller, helper } = world();
    const out = await controller.submitBatch(req(ADMIN, ['admin']), {
      items: [del(ID.stuB), del(ID.stuA), del(ID.stuT)],
    });
    expect(out.map((r) => r.status)).toEqual([
      'UNSUPPORTED_VERSION',
      'UNSUPPORTED_VERSION',
      'UNSUPPORTED_VERSION',
    ]);
    expect(JSON.stringify(out)).not.toMatch(/u-|org-|tenant-|e0000000/);
    expect(helper.softDeleteSafe).not.toHaveBeenCalled();
  });

  it('an impersonated admin deletes nothing, single or batch', async () => {
    const { controller, helper } = world();
    const impersonated = req(ADMIN, ['admin'], {
      actorSub: 'u-support',
      impersonationSessionId: 's-1',
    });
    await expect(
      controller.submit(impersonated, del(ID.stuA)),
    ).rejects.toBeInstanceOf(DomainException);
    const out = await controller.submitBatch(impersonated, {
      items: [del(ID.stuA)],
    });
    expect(out).toEqual([
      expect.objectContaining({
        status: 'UNAUTHORIZED',
        code: ErrorCode.OPERATION_NOT_PERMITTED,
      }),
    ]);
    expect(helper.softDeleteSafe).not.toHaveBeenCalled();
  });
});
