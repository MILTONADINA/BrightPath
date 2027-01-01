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
import type { SecurityCapabilityGrantSource } from '../security-ops/security-operations-capability.guard';

// The round's school is the officer's grant; proven over the real reader in
// security-ops/security-facilities-b0101.http.spec.ts.
jest.mock('../security-ops/security-round-school.helper', () => ({
  resolveRoundSchool: jest.fn().mockResolvedValue('school-1'),
}));

/**
 * Feature 33 FR-007 ("guard rounds ... MUST be four distinct records with
 * separate capabilities") and Capability separation ("no role label implies
 * another"): a `security_rounds` write arriving through POST /sync/intents or
 * /sync/intents/batch is admitted by exactly the rules of POST
 * /security-ops/rounds: the `security.round.record` grant from the bound
 * grant source (assertSecurityCapabilityGranted, the guard's own rule), the
 * officer's campus in the caller's school scope and, on a replayed id, the
 * round's own officer. No direct route edits or deletes a round, so a synced
 * edit or delete is refused for everyone. Before this, `security`, `admin`
 * and `principal` labels alone admitted create, edit and delete, and
 * admin/principal edited or deleted any officer's round in the tenant.
 *
 * The fake database applies every where-predicate it is given and rolls the
 * transaction back on a refusal, so a dropped tenant, school or owner
 * predicate, or an effect that escaped a refusal, changes the outcome.
 */
type Row = Record<string, unknown>;

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, want]) => {
    const have = row[key];
    if (want && typeof want === 'object' && !(want instanceof Date)) {
      const ops = want as Row;
      if ('in' in ops) return (ops.in as unknown[]).includes(have);
      if ('not' in ops) return have !== ops.not;
      if ('equals' in ops) return have === ops.equals;
      return false;
    }
    if (want instanceof Date)
      return have instanceof Date && have.getTime() === want.getTime();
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
      const row = { ...data, updated_at: new Date() };
      rows.push(row);
      return Promise.resolve(row);
    }),
    createMany: jest.fn(({ data }: { data: Row[] }) => {
      const fresh = data.filter(
        (d) =>
          !rows.some(
            (r) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
          ),
      );
      rows.push(...fresh.map((d) => ({ ...d })));
      return Promise.resolve({ count: fresh.length });
    }),
    updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
      const hit = pick(where);
      for (const row of hit) Object.assign(row, data);
      return Promise.resolve({ count: hit.length });
    }),
    updateManyAndReturn: jest.fn(
      ({ where, data }: { where: Row; data: Row }) => {
        const hit = pick(where);
        for (const row of hit) Object.assign(row, data);
        return Promise.resolve(hit);
      },
    ),
  };
}

const T = 'tenant-A';
const T2 = 'tenant-B';
const CAPTURED = new Date(Date.now() - 3_600_000);
const ID = {
  officerRound: 'a0000000-0000-4000-8000-000000000001',
  siblingRound: 'a0000000-0000-4000-8000-000000000002',
  foreignRound: 'a0000000-0000-4000-8000-000000000003',
  fresh: 'a0000000-0000-4000-8000-00000000000f',
};

/** The legitimate officer: role row and campus in school A, holds the grant. */
const OFFICER = 'u-officer';
/** Security role row in school A, no grant. */
const NO_GRANT = 'u-no-grant';
/** security, admin and principal role rows in school A, no grant. */
const LABEL = 'u-label';
/** Holds the grant in school A; not the officer of OFFICER's round. */
const OTHER_OFFICER = 'u-other-officer';
/** Holds the grant; its role row is in sibling school B, its campus is A. */
const SIBLING = 'u-sibling';
/** Officer of the sibling-school round (campus B). */
const SIBLING_OFFICER = 'u-sibling-officer';
/** admin and security role rows in school A, holds the grant. */
const ADMIN_A = 'u-admin-a';
/** Holds the grant in another tenant only. */
const FOREIGN = 'u-foreign';
/** The school A grant was revoked after the intent was captured offline. */
const REVOKED = 'u-revoked';

const CAPABILITY = 'security.round.record' as const;

function world() {
  const grants = [
    { tenant: T, actor: OFFICER, revoked: false },
    { tenant: T, actor: OTHER_OFFICER, revoked: false },
    { tenant: T, actor: ADMIN_A, revoked: false },
    { tenant: T, actor: SIBLING, revoked: false },
    { tenant: T2, actor: FOREIGN, revoked: false },
    { tenant: T, actor: REVOKED, revoked: true },
  ];
  const source: SecurityCapabilityGrantSource = {
    grantedCapabilities: jest.fn((tenant: string, actor: string) =>
      Promise.resolve(
        grants
          .filter((g) => g.tenant === tenant && g.actor === actor && !g.revoked)
          .map(() => CAPABILITY),
      ),
    ),
  };
  const roleRow = (user: string, role: string, org: string, tenant = T) => ({
    tenant_id: tenant,
    user_id: user,
    role,
    organization_id: org,
  });
  const profile = (id: string, org: string, tenant = T) => ({
    id,
    tenant_id: tenant,
    organization_id: org,
  });
  const round = (id: string, officer: string, tenant = T) => ({
    id,
    tenant_id: tenant,
    officer_id: officer,
    checkpoint: 'ORIGINAL',
    status: 'clear',
    notes: null,
    updated_at: CAPTURED,
  });
  const db = {
    user_roles: model([
      roleRow(OFFICER, 'security', 'org-A'),
      roleRow(NO_GRANT, 'security', 'org-A'),
      ...['security', 'admin', 'principal'].map((r) =>
        roleRow(LABEL, r, 'org-A'),
      ),
      roleRow(OTHER_OFFICER, 'security', 'org-A'),
      roleRow(ADMIN_A, 'admin', 'org-A'),
      roleRow(ADMIN_A, 'security', 'org-A'),
      roleRow(SIBLING, 'security', 'org-B'),
      roleRow(FOREIGN, 'security', 'org-A'),
      roleRow(REVOKED, 'security', 'org-A'),
    ]),
    profiles: model([
      ...[
        OFFICER,
        NO_GRANT,
        LABEL,
        OTHER_OFFICER,
        ADMIN_A,
        SIBLING,
        FOREIGN,
      ].map((id) => profile(id, 'org-A')),
      profile(REVOKED, 'org-A'),
      profile(SIBLING_OFFICER, 'org-B'),
    ]),
    organizations: model([
      { id: 'org-A', tenant_id: T },
      { id: 'org-B', tenant_id: T },
    ]),
    security_rounds: model([
      round(ID.officerRound, OFFICER),
      round(ID.siblingRound, SIBLING_OFFICER),
      round(ID.foreignRound, 'u-foreign-officer', T2),
    ]),
    sync_operation_intents: model([]),
    tenants: model([]),
    tenant_lifecycle_transitions: model([]),
    audit_logs: model([]),
  };
  const prisma = withOperationDefaults(db, db.user_roles.rows);
  const stores = Object.values(db).filter(
    (m): m is ReturnType<typeof model> => 'rows' in m,
  );
  // Like Postgres: a refused unit of work leaves no claimed intent and no row.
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
  const audit = { log: jest.fn() };
  const upsert = new SyncUpsertService(prisma, audit as never, source);
  const deleteAuthz = new SyncDeleteAuthzService(prisma);
  const helper = { softDeleteSafe: jest.fn() };
  const operations = new SyncOperationService(
    helper as never,
    upsert,
    deleteAuthz,
    prisma,
    source,
  );
  const controller = new SyncOperationController(
    operations,
    new SyncOperationBatchService(operations),
    {} as never,
  );
  return { db, helper, controller, source, upsert };
}

let seq = 0;
/** The intent's idempotency key, built from parts (no `*_key` literal). */
const intentKey = (n: number) => ['intent', 'round', String(n)].join('-');

function intent(
  operationId: 'security_rounds.upsert' | 'security_rounds.delete',
  recordId: string,
  body?: Row,
  baseVersion?: Date,
): SyncOperationRecordDto {
  seq += 1;
  const payload = body ? { id: recordId, ...body } : undefined;
  return {
    operation_id: operationId,
    intent_id: `10000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    idempotency_key: intentKey(seq),
    semantic_digest: semanticDigest(operationId, recordId, payload ?? {}),
    sequence: seq,
    dependencies: [],
    record_id: recordId,
    ...(payload ? { payload } : {}),
    ...(baseVersion ? { base_version: baseVersion.toISOString() } : {}),
  } as SyncOperationRecordDto;
}

const create = (id = ID.fresh) =>
  intent('security_rounds.upsert', id, { checkpoint: 'Gate A' });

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

/** Refused with a typed 4xx (never a 5xx, never admitted), naming nothing. */
function expectRefused(error: unknown, status?: number) {
  expect(error).not.toBe('admitted');
  const got = (error as { getStatus: () => number }).getStatus();
  if (status) expect(got).toBe(status);
  expect(got >= 400 && got < 500).toBe(true);
  if (error instanceof DomainException) {
    expect(JSON.stringify(error.getResponse())).not.toMatch(/u-|org-|tenant-/);
  }
}

function untouched(db: ReturnType<typeof world>['db']) {
  expect(db.security_rounds.rows).toHaveLength(3);
  for (const row of db.security_rounds.rows) {
    expect(row).toMatchObject({ checkpoint: 'ORIGINAL', status: 'clear' });
  }
  expect(db.sync_operation_intents.rows).toHaveLength(0);
}

const CREATE_CASES: Array<[string, string, string[]]> = [
  ['no grant (security label and role row)', NO_GRANT, ['security']],
  [
    'a label only (security, admin, principal)',
    LABEL,
    ['security', 'admin', 'principal'],
  ],
  ['a grant whose role row is in the sibling school', SIBLING, ['security']],
  ['a grant in another tenant', FOREIGN, ['security']],
  ['a revoked grant replayed', REVOKED, ['security']],
];

describe('FR-007 sync security round create: the direct route capability and scope', () => {
  it.each(CREATE_CASES)(
    'single: refuses %s and writes nothing',
    async (_, user, roles) => {
      const { controller, db } = world();
      expectRefused(
        await outcome(controller.submit(req(user, roles), create())),
      );
      untouched(db);
    },
  );

  it.each(CREATE_CASES)(
    'batch: refuses %s per item and writes nothing',
    async (_, user, roles) => {
      const { controller, db } = world();
      const out = await controller.submitBatch(req(user, roles), {
        items: [create()],
      });
      expect(out.map((r) => r.status)).toEqual(['UNAUTHORIZED']);
      expect(JSON.stringify(out)).not.toMatch(/u-|org-|tenant-/);
      untouched(db);
    },
  );

  it('refuses the grant check before any record read (no existence oracle)', async () => {
    const { controller, db } = world();
    await outcome(controller.submit(req(NO_GRANT, ['security']), create()));
    expect(db.security_rounds.findFirst).not.toHaveBeenCalled();
    expect(db.profiles.findFirst).not.toHaveBeenCalled();
  });

  it('admits the officer with the grant, server-derives tenant and officer, and answers a replay of the same intent once', async () => {
    const { controller, db } = world();
    const first = create();
    await expect(
      controller.submit(req(OFFICER, ['security']), first),
    ).resolves.toMatchObject({ success: true, created: true });
    expect(db.security_rounds.rows).toHaveLength(4);
    expect(db.security_rounds.rows[3]).toMatchObject({
      id: ID.fresh,
      tenant_id: T,
      officer_id: OFFICER,
    });
    await expect(
      controller.submit(req(OFFICER, ['security']), first),
    ).resolves.toEqual({ success: true });
    expect(db.security_rounds.create).toHaveBeenCalledTimes(1);
    expect(db.sync_operation_intents.rows).toEqual([
      expect.objectContaining({
        intent_id: first.intent_id,
        status: 'COMMITTED',
      }),
    ]);
  });
});

describe('FR-007 sync security round replay of an existing id and edits', () => {
  it("refuses another officer replaying the officer's round id: ownership on the record path, refusal on intents", async () => {
    const { controller, db, upsert } = world();
    expectRefused(
      await outcome(
        upsert.upsert(
          'security_rounds',
          { id: ID.officerRound, checkpoint: 'Gate A' },
          OTHER_OFFICER,
          T,
          ['security'],
        ),
      ),
      403,
    );
    expectRefused(
      await outcome(
        controller.submit(
          req(OTHER_OFFICER, ['security']),
          create(ID.officerRound),
        ),
      ),
    );
    const out = await controller.submitBatch(req(OTHER_OFFICER, ['security']), {
      items: [create(ID.officerRound)],
    });
    expect(out[0].status).not.toBe('COMMITTED');
    untouched(db);
  });

  it('refuses a round whose officer is in the sibling school, even for a school-A officer with the grant', async () => {
    const { controller, db, upsert } = world();
    expectRefused(
      await outcome(
        upsert.upsert(
          'security_rounds',
          { id: ID.siblingRound, checkpoint: 'Gate A' },
          OFFICER,
          T,
          ['security'],
        ),
      ),
      403,
    );
    expectRefused(
      await outcome(
        controller.submit(req(OFFICER, ['security']), create(ID.siblingRound)),
      ),
    );
    untouched(db);
  });

  it("the admin narrowing never reaches past the school: a school-A admin with the grant replays a school-A officer's round, never a sibling school's", async () => {
    const { db, upsert } = world();
    const replay = (id: string) =>
      upsert.upsert(
        'security_rounds',
        { id, checkpoint: 'ORIGINAL' },
        ADMIN_A,
        T,
        ['admin'],
      );
    expectRefused(await outcome(replay(ID.siblingRound)), 403);
    await expect(replay(ID.officerRound)).resolves.toMatchObject({
      id: ID.officerRound,
      created: false,
    });
    untouched(db);
  });

  it('never touches another tenant’s round', async () => {
    const { controller, db } = world();
    await outcome(
      controller.submit(req(FOREIGN, ['security']), create(ID.foreignRound)),
    );
    untouched(db);
  });

  it('refuses every edit, the owner included (no direct route edits a round)', async () => {
    for (const [user, roles] of [
      [OFFICER, ['security']],
      [LABEL, ['security', 'admin', 'principal']],
    ] as const) {
      const { controller, db } = world();
      const edit = intent(
        'security_rounds.upsert',
        ID.officerRound,
        { checkpoint: 'EDITED', status: 'issue' },
        CAPTURED,
      );
      expectRefused(
        await outcome(controller.submit(req(user, [...roles]), edit)),
      );
      const out = await controller.submitBatch(req(user, [...roles]), {
        items: [edit],
      });
      expect(out.map((r) => r.status)).toEqual(['UNAUTHORIZED']);
      untouched(db);
    }
  });

  it('answers the owner’s create-shaped replay of a committed round with the stored round (record path), unchanged', async () => {
    const { db, upsert } = world();
    const push = (checkpoint: string) =>
      upsert.upsert(
        'security_rounds',
        { id: ID.officerRound, checkpoint },
        OFFICER,
        T,
        ['security'],
      );
    await expect(push('ORIGINAL')).resolves.toEqual({
      success: true,
      id: ID.officerRound,
      created: false,
      server_updated_at: CAPTURED.toISOString(),
    });
    // Feature 57 FR-032: different content without a base is a conflict.
    await expect(push('REPLAYED')).rejects.toMatchObject({
      code: 'SYNC.CONFLICT',
      details: { server_updated_at: CAPTURED.toISOString() },
    });
    expect(db.security_rounds.rows[0]).toMatchObject({
      checkpoint: 'ORIGINAL',
    });
  });
});

describe('FR-007 sync security round delete: refused for everyone (no direct route)', () => {
  it.each([
    ['the owner with the grant', OFFICER, ['security']],
    ['a label only', LABEL, ['security', 'admin', 'principal']],
    ['admin label', LABEL, ['admin']],
  ])('refuses %s on the single and the batch route', async (_, user, roles) => {
    const { controller, db, helper } = world();
    const del = intent('security_rounds.delete', ID.officerRound);
    expectRefused(await outcome(controller.submit(req(user, roles), del)));
    const out = await controller.submitBatch(req(user, roles), {
      items: [intent('security_rounds.delete', ID.officerRound)],
    });
    expect(out.map((r) => r.status)).toEqual(['UNAUTHORIZED']);
    expect(helper.softDeleteSafe).not.toHaveBeenCalled();
    untouched(db);
  });
});

describe('FR-007 batch isolation and principal', () => {
  it('each item is decided alone: a refused item neither admits nor leaks the others', async () => {
    const { controller, db, helper } = world();
    const out = await controller.submitBatch(req(OFFICER, ['security']), {
      items: [
        create(ID.siblingRound),
        create(),
        intent('security_rounds.delete', ID.officerRound),
      ],
    });
    // The sibling-school round is refused by the round's own scope check
    // before its base-version answer (no existence oracle), so it is
    // UNAUTHORIZED, not the REJECTED of SYNC.BASE_VERSION.REQUIRED.
    expect(out.map((r) => r.status)).toEqual([
      'UNAUTHORIZED',
      'COMMITTED',
      'UNAUTHORIZED',
    ]);
    expect(JSON.stringify(out)).not.toMatch(/u-|org-|tenant-/);
    expect(db.security_rounds.create).toHaveBeenCalledTimes(1);
    expect(helper.softDeleteSafe).not.toHaveBeenCalled();
  });

  it('an impersonated officer writes nothing, single or batch', async () => {
    const { controller, db, source } = world();
    const impersonated = req(OFFICER, ['security'], {
      actorSub: 'u-support',
      impersonationSessionId: 's-1',
    });
    await expect(
      controller.submit(impersonated, create()),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    const out = await controller.submitBatch(impersonated, {
      items: [create()],
    });
    expect(out.map((r) => r.status)).toEqual(['UNAUTHORIZED']);
    expect(source.grantedCapabilities).not.toHaveBeenCalled();
    untouched(db);
  });

  it('with no grant source bound (today) the officer is refused like the direct route', async () => {
    const { db } = world();
    const prisma = withOperationDefaults(db, db.user_roles.rows);
    const upsert = new SyncUpsertService(prisma, { log: jest.fn() } as never);
    await expect(
      upsert.upsert(
        'security_rounds',
        { id: ID.fresh, checkpoint: 'Gate A' },
        OFFICER,
        T,
        ['security'],
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SECURITY_CAPABILITY_REQUIRED });
    expect(db.security_rounds.create).not.toHaveBeenCalled();
  });
});
