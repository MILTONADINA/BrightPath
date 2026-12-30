import { ErrorCode } from '../common/errors/error-codes';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * Independent verification of commit 07323dc4a3 for attendance (the
 * builder's INV-AUTHZ-025 block covers grades): on POST /sync/intents and
 * /sync/intents/batch the base-version answers (SYNC.BASE_VERSION.REQUIRED
 * and .STALE, which name the server version) run only after the table's own
 * authorization, so a caller who is NOT authorized for the register gets a
 * byte-identical answer whether the register id exists or not.
 *
 *   feature 57 FR-028: every sync operation "MUST predicate tenant, school
 *   leaf and resource explicitly"; feature 01 FR-002 / line 282: capture
 *   needs BP-ATTENDANCE-CAPTURE-001 and "a role label or rank ... grants
 *   none".
 *
 * Unauthorized callers probed: no grant (teacher row, assigned), a principal
 * and admin label with no grant, and a grant holder of the same school who is
 * not assigned to the class. Each probes an existing register (no base, and
 * a stale base) and a fresh id naming the same class. The control: the
 * assigned grant holder does get SYNC.BASE_VERSION.REQUIRED / .STALE on the
 * existing register, so the probe would see a leak if the order regressed.
 */
type Row = Record<string, unknown>;

function matches(row: unknown, where: Row): boolean {
  if (!row || typeof row !== 'object') return false;
  const r = row as Row;
  return Object.entries(where).every(([key, want]) => {
    if (key === 'AND') return (want as Row[]).every((w) => matches(r, w));
    if (key === 'OR') return (want as Row[]).some((w) => matches(r, w));
    const have = r[key];
    if (want === null) return have === null || have === undefined;
    if (want === undefined) return true;
    if (typeof want !== 'object' || want instanceof Date) {
      if (want instanceof Date && have instanceof Date) {
        return want.getTime() === have.getTime();
      }
      return have === want;
    }
    const ops = want as Row;
    if ('is' in ops) return matches(have, ops.is as Row);
    const time = (v: unknown) => (v instanceof Date ? v.getTime() : v);
    const known = ['in', 'lte', 'gte', 'gt', 'not'];
    if (!Object.keys(ops).some((k) => known.includes(k)))
      return matches(have, ops);
    if ('in' in ops && !(ops.in as unknown[]).includes(have)) return false;
    if ('not' in ops) {
      const not = ops.not;
      if (not === null) return have !== null && have !== undefined;
      if (have === not) return false;
    }
    if (have === null || have === undefined)
      return !('lte' in ops || 'gte' in ops || 'gt' in ops);
    const h = time(have) as number;
    if ('lte' in ops && !(h <= (time(ops.lte) as number))) return false;
    if ('gte' in ops && !(h >= (time(ops.gte) as number))) return false;
    if ('gt' in ops && !(h > (time(ops.gt) as number))) return false;
    return true;
  });
}

function model(rows: Row[]) {
  const pick = (args: { where?: Row; take?: number } = {}) =>
    rows
      .filter((r) => matches(r, args.where ?? {}))
      .slice(0, args.take ?? rows.length);
  return {
    rows,
    findMany: jest.fn((args?: { where?: Row; take?: number }) =>
      Promise.resolve(pick(args).map((r) => ({ ...r }))),
    ),
    findFirst: jest.fn((args?: { where?: Row; include?: Row }) => {
      const hit = pick({ ...args, take: 1 })[0];
      if (!hit) return Promise.resolve(null);
      return Promise.resolve(
        args?.include?.attendance_entries
          ? { ...hit, attendance_entries: [] }
          : { ...hit },
      );
    }),
    findUnique: jest.fn((args?: { where?: Row }) =>
      Promise.resolve(pick({ ...args, take: 1 })[0] ?? null),
    ),
    count: jest.fn((args?: { where?: Row }) =>
      Promise.resolve(pick(args).length),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { updated_at: new Date(), ...data };
      rows.push(row);
      return Promise.resolve({ ...row });
    }),
    createMany: jest.fn(({ data }: { data: Row[] }) => {
      rows.push(...data.map((d) => ({ ...d })));
      return Promise.resolve({ count: data.length });
    }),
    updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
      const hit = pick({ where });
      for (const row of hit) Object.assign(row, data);
      return Promise.resolve({ count: hit.length });
    }),
    updateManyAndReturn: jest.fn(
      ({ where, data }: { where: Row; data: Row }) => {
        const hit = pick({ where });
        for (const row of hit) Object.assign(row, data);
        return Promise.resolve(hit.map((r) => ({ ...r })));
      },
    ),
  };
}

const T = 'tenant-A';
const past = new Date(Date.now() - 30 * 86_400_000);
const DAY = '2026-08-14';
const CLASS = 'c0000000-0000-4000-8000-0000000000a1';
const EXISTING = 'd0000000-0000-4000-8000-000000000001';
const FRESH = 'd0000000-0000-4000-8000-000000000002';
const SERVER_VERSION = new Date(Date.now() - 86_400_000);
const STALE_BASE = new Date(Date.now() - 2 * 86_400_000).toISOString();

/** Grant in school A, homeroom teacher of the class: the authorized writer. */
const TEACHER = 'u-teacher';
/** Teacher row in school A, teaches the class, no grant. */
const NO_GRANT = 'u-no-grant';
/** principal + admin rows in school A, no grant. */
const LABEL = 'u-label';
/** Grant and teacher row in school A, not assigned to the class. */
const UNASSIGNED = 'u-unassigned';

function world() {
  const grant = (principal: string) => ({
    id: `grant-${principal}`,
    tenant_id: T,
    scope_kind: 'SCHOOL',
    principal_id: principal,
    role: 'teacher',
    status: 'ACTIVE',
    effective_from: past,
    effective_to: null,
    organization_id: 'org-A',
  });
  const roleRow = (user: string, role: string) => ({
    tenant_id: T,
    user_id: user,
    role,
    organization_id: 'org-A',
  });
  const db = staffedAt(
    {
      organizations: model([
        {
          id: 'org-A',
          tenant_id: T,
          type: 'school',
          is_active: true,
          archived_at: null,
        },
      ]),
      access_grants: model([grant(TEACHER), grant(UNASSIGNED)]),
      access_grant_revocations: model([]),
      // The teaching rule reads the live profile of a person with no staff row.
      profiles: model([]),
      user_roles: model([
        roleRow(TEACHER, 'teacher'),
        roleRow(NO_GRANT, 'teacher'),
        roleRow(LABEL, 'principal'),
        roleRow(LABEL, 'admin'),
        roleRow(UNASSIGNED, 'teacher'),
      ]),
      staff: model([
        {
          id: 'st-teacher',
          tenant_id: T,
          organization_id: 'org-A',
          user_id: TEACHER,
          deleted_at: null,
        },
      ]),
      classes: model([
        {
          id: CLASS,
          tenant_id: T,
          organization_id: 'org-A',
          class_teacher_id: 'st-teacher',
        },
      ]),
      class_sections: model([]),
      class_subjects: model([
        {
          tenant_id: T,
          teacher_id: NO_GRANT,
          class_sections: { class_id: CLASS, tenant_id: T },
        },
      ]),
      attendance_records: model([
        {
          id: EXISTING,
          tenant_id: T,
          class_id: CLASS,
          organization_id: 'org-A',
          classes: { organization_id: 'org-A' },
          date: new Date(`${DAY}T00:00:00.000Z`),
          status: 'draft',
          notes: null,
          updated_at: SERVER_VERSION,
        },
      ]),
      attendance_entries: model([]),
      tenants: model([{ id: T, timezone: 'UTC' }]),
      tenant_lifecycle_transitions: model([]),
      sync_operation_intents: model([]),
      sync_conflicts: model([]),
      audit_logs: model([]),
    },
    'org-A',
  );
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
  const operations = new SyncOperationService(
    { softDeleteSafe: jest.fn() } as never,
    new SyncUpsertService(prisma, { log: jest.fn() } as never),
    new SyncDeleteAuthzService(prisma),
    prisma,
  );
  const sync = new SyncOperationController(
    operations,
    new SyncOperationBatchService(operations),
    {} as never,
  );
  return { db, sync };
}

let seq = 0;
function intent(
  recordId: string,
  baseVersion?: string,
): SyncOperationRecordDto {
  seq += 1;
  const payload = {
    id: recordId,
    class_id: CLASS,
    date: DAY,
    status: 'submitted',
  };
  return {
    operation_id: 'attendance_records.upsert',
    intent_id: `61000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    idempotency_key: ['intent', 'oracle', String(seq)].join('-'),
    semantic_digest: semanticDigest(
      'attendance_records.upsert',
      recordId,
      payload,
    ),
    sequence: seq,
    dependencies: [],
    record_id: recordId,
    payload,
    ...(baseVersion ? { base_version: baseVersion } : {}),
  } as never;
}

const req = (user: string, roles: string[]) =>
  ({ user: { sub: user, tenant_id: T }, userRoles: roles }) as never;

/** What the client sees for one intent: status and body. */
async function single(
  user: string,
  roles: string[],
  dto: SyncOperationRecordDto,
) {
  const { sync, db } = world();
  try {
    await sync.submit(req(user, roles), dto);
    return { seen: 'admitted', db };
  } catch (error) {
    const e = error as {
      getStatus?: () => number;
      getResponse?: () => unknown;
    };
    return {
      seen: JSON.stringify({
        status: e.getStatus?.(),
        body: e.getResponse?.(),
      }),
      db,
    };
  }
}

/** What the client sees for one batch item, without its own intent id. */
async function batchItem(
  user: string,
  roles: string[],
  dto: SyncOperationRecordDto,
) {
  const { sync, db } = world();
  const [item] = await sync.submitBatch(req(user, roles), {
    items: [dto],
  } as never);
  const { intent_id: _id, ...rest } = item;
  return { seen: JSON.stringify(rest), db };
}

const UNAUTHORIZED: Array<[string, string, string[]]> = [
  ['no capture grant (assigned teacher row)', NO_GRANT, ['teacher']],
  [
    'a principal and admin label without a grant',
    LABEL,
    ['principal', 'admin'],
  ],
  [
    'a grant holder of the same school not assigned to the class',
    UNASSIGNED,
    ['teacher'],
  ],
];

function unchanged(db: ReturnType<typeof world>['db']) {
  expect(db.attendance_records.rows).toHaveLength(1);
  expect(db.attendance_records.rows[0]).toMatchObject({
    id: EXISTING,
    status: 'draft',
    updated_at: SERVER_VERSION,
  });
  expect(db.sync_operation_intents.rows).toHaveLength(0);
}

describe('INV-AUTHZ-025 / commit 07323dc4a3 (attendance): no base-version existence oracle on /sync/intents', () => {
  it('control: the authorized teacher is told REQUIRED, then STALE (with the server version), for the existing register', async () => {
    const missing = await single(TEACHER, ['teacher'], intent(EXISTING));
    expect(JSON.parse(missing.seen)).toMatchObject({
      status: 400,
      body: { code: ErrorCode.SYNC_BASE_VERSION_REQUIRED },
    });
    const stale = await single(
      TEACHER,
      ['teacher'],
      intent(EXISTING, STALE_BASE),
    );
    expect(stale.seen).toContain(SERVER_VERSION.toISOString());
    const batch = await batchItem(TEACHER, ['teacher'], intent(EXISTING));
    expect(JSON.parse(batch.seen)).toMatchObject({
      code: ErrorCode.SYNC_BASE_VERSION_REQUIRED,
    });
  });

  it.each(UNAUTHORIZED)(
    'POST /sync/intents, %s: existing (no base, stale base) and fresh id answer byte-identically, naming no version',
    async (_case, user, roles) => {
      const fresh = await single(user, roles, intent(FRESH));
      const noBase = await single(user, roles, intent(EXISTING));
      const staleBase = await single(user, roles, intent(EXISTING, STALE_BASE));
      expect(fresh.seen).not.toBe('admitted');
      expect(noBase.seen).toBe(fresh.seen);
      expect(staleBase.seen).toBe(fresh.seen);
      expect(JSON.parse(fresh.seen)).toMatchObject({ status: 403 });
      expect(fresh.seen).not.toMatch(/BASE_VERSION|server_updated_at|d0000000/);
      for (const probe of [fresh, noBase, staleBase]) unchanged(probe.db);
    },
  );

  it.each(UNAUTHORIZED)(
    'POST /sync/intents/batch, %s: existing (no base, stale base) and fresh id items answer byte-identically',
    async (_case, user, roles) => {
      const fresh = await batchItem(user, roles, intent(FRESH));
      const noBase = await batchItem(user, roles, intent(EXISTING));
      const staleBase = await batchItem(
        user,
        roles,
        intent(EXISTING, STALE_BASE),
      );
      expect(JSON.parse(fresh.seen)).toMatchObject({ status: 'UNAUTHORIZED' });
      expect(noBase.seen).toBe(fresh.seen);
      expect(staleBase.seen).toBe(fresh.seen);
      for (const probe of [fresh, noBase, staleBase]) unchanged(probe.db);
    },
  );
});
