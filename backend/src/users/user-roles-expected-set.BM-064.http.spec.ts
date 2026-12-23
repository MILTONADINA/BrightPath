/**
 * BM-064: a role save sends a full set, so a save built on a read that predates
 * another write would grant a removed role again. The server refuses it.
 *
 * Real routes over HTTP with the real RolesGuard, RecentReauthGuard, pipe,
 * filter, service and helpers. Only SupabaseGuard is stubbed, to say who is
 * signed in. The store is in memory: `$transaction` runs one caller at a time
 * (the per tenant and user lock) and keeps a caller's writes only if it
 * returns. No database runs here.
 *
 * The admitted actor holds the founder's tenant-wide `owner` row, which is what
 * these routes admit: RolesGuard and resolveUserRoleAdminRows read user_roles.
 */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { RolesGuard } from '../auth/roles.guard';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { UserRolesController } from './user-roles.controller';
import { UsersRolesAdminService } from './users-roles-admin.service';
import { roleRemovalTxModels } from './users-assurance.spec-helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OWNER = '22222222-2222-4222-8222-222222222222';
const SECOND_OWNER = '33333333-3333-4333-8333-333333333333';
const TARGET = '44444444-4444-4444-8444-444444444444';

interface RoleRow {
  id: string;
  user_id: string;
  tenant_id: string;
  organization_id: string | null;
  role: string;
}
type Filter = string | null | { in: string[] } | undefined;
type Where = Partial<Record<keyof RoleRow, Filter>>;

const matches = (row: RoleRow, where: Where) =>
  (Object.keys(where) as (keyof RoleRow)[]).every((key) => {
    const wanted = where[key];
    if (wanted === undefined) return true;
    if (wanted !== null && typeof wanted === 'object')
      return wanted.in.includes(String(row[key]));
    return row[key] === wanted;
  });

/** The stored rows, and how many writes reached them. */
function makeStore() {
  const grant = (user_id: string, role: string): RoleRow => ({
    id: `${user_id}:${role}`,
    user_id,
    tenant_id: TENANT,
    organization_id: null,
    role,
  });
  const state = {
    roles: [
      grant(OWNER, 'owner'),
      grant(SECOND_OWNER, 'owner'),
      grant(TARGET, 'teacher'),
      grant(TARGET, 'admin'),
    ],
    fullName: 'Before',
    writes: 0,
  };
  return { state, grant };
}

describe('BM-064: PUT /user-roles refuses a save made from a stale read', () => {
  let app: INestApplication;
  let store: ReturnType<typeof makeStore>;
  /** When set, the next transaction waits here before it commits. */
  let holdCommit: Promise<void> | null = null;
  let held: () => void = () => undefined;

  const roleModel = (
    rows: () => RoleRow[],
    set: (next: RoleRow[]) => void,
  ) => ({
    findMany: jest.fn((args: { where: Where }) =>
      Promise.resolve(rows().filter((row) => matches(row, args.where))),
    ),
    findFirst: jest.fn((args: { where: Where }) =>
      Promise.resolve(rows().find((row) => matches(row, args.where)) ?? null),
    ),
    create: jest.fn((args: { data: Omit<RoleRow, 'id'> }) => {
      const row = store.grant(args.data.user_id, args.data.role);
      store.state.writes += 1;
      set([...rows(), row]);
      return Promise.resolve(row);
    }),
    createMany: jest.fn((args: { data: Omit<RoleRow, 'id'>[] }) => {
      store.state.writes += 1;
      set([
        ...rows(),
        ...args.data.map((data) => store.grant(data.user_id, data.role)),
      ]);
      return Promise.resolve({ count: args.data.length });
    }),
    deleteMany: jest.fn((args: { where: Where }) => {
      store.state.writes += 1;
      set(rows().filter((row) => !matches(row, args.where)));
      return Promise.resolve({ count: 1 });
    }),
  });

  const profile = (fullName: string) => ({
    id: TARGET,
    tenant_id: TENANT,
    organization_id: null,
    email: 'target@example.test',
    full_name: fullName,
  });

  let queue: Promise<unknown> = Promise.resolve();
  async function runTransaction(mutate: (tx: unknown) => Promise<unknown>) {
    const staged = {
      roles: [...store.state.roles],
      fullName: store.state.fullName,
    };
    const tx = {
      ...roleRemovalTxModels(),
      $executeRaw: jest.fn().mockResolvedValue(1),
      profiles: {
        findFirst: jest.fn(() => Promise.resolve(profile(staged.fullName))),
        updateMany: jest.fn((args: { data: { full_name?: string } }) => {
          store.state.writes += 1;
          staged.fullName = args.data.full_name ?? staged.fullName;
          return Promise.resolve({ count: 1 });
        }),
      },
      user_roles: roleModel(
        () => staged.roles,
        (next) => (staged.roles = next),
      ),
    };
    const result = await mutate(tx);
    if (holdCommit) {
      const wait = holdCommit;
      holdCommit = null;
      held();
      await wait;
    }
    Object.assign(store.state, staged);
    return result;
  }

  beforeAll(async () => {
    const prisma = {
      ...requestSnapshotReads({ tenantId: TENANT }),
      user_roles: roleModel(
        () => store.state.roles,
        (next) => (store.state.roles = next),
      ),
      session_reauth_proofs: {
        findFirst: jest.fn(() =>
          Promise.resolve({
            authenticated_at: new Date(),
            method: 'password',
          }),
        ),
      },
      $transaction: jest.fn((mutate: (tx: unknown) => Promise<unknown>) => {
        const result = queue.then(() => runTransaction(mutate));
        queue = result.catch(() => undefined);
        return result;
      }),
    };
    const session = {
      canActivate: (context: {
        switchToHttp: () => { getRequest: () => Record<string, unknown> };
      }) => {
        const req = context.switchToHttp().getRequest() as {
          headers: Record<string, string | undefined>;
          user?: Record<string, unknown>;
        };
        req.user = {
          sub: req.headers['x-actor'] ?? OWNER,
          tenant_id: TENANT,
          sessionId: 'session-1',
        };
        return true;
      },
    };
    const module = await Test.createTestingModule({
      controllers: [UserRolesController],
      providers: [
        UsersRolesAdminService,
        RolesGuard,
        RecentReauthGuard,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(session)
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => app.close());

  beforeEach(() => {
    store = makeStore();
    holdCommit = null;
  });

  const storedRoles = () =>
    store.state.roles
      .filter((row) => row.user_id === TARGET)
      .map((row) => row.role)
      .sort();

  /** What a dialog loads: the tenant-wide roles the server answers now. */
  async function readRoles(actor = OWNER): Promise<string[]> {
    const res = await request(app.getHttpServer())
      .get(`/user-roles/${TARGET}`)
      .set('x-actor', actor)
      .expect(200);
    return (res.body as RoleRow[])
      .filter((row) => row.organization_id === null)
      .map((row) => row.role);
  }

  const save = (body: object, actor = OWNER, path = `/user-roles/${TARGET}`) =>
    request(app.getHttpServer()).put(path).set('x-actor', actor).send(body);

  const expectStale = (res: request.Response) => {
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ error: { code: 'SYNC.CONFLICT' } });
  };

  it('two saves from one read: the second answers 409 and writes nothing', async () => {
    const read = await readRoles();

    const first = await save({
      roles: ['teacher', 'hod'],
      expected_roles: read,
    });
    expect(first.status).toBe(200);
    const writesAfterFirst = store.state.writes;

    const second = await save({
      roles: ['teacher', 'admin', 'exam_officer'],
      expected_roles: read,
    });

    expectStale(second);
    expect(store.state.writes).toBe(writesAfterFirst);
    expect(storedRoles()).toEqual(['hod', 'teacher']);
    // The refusal names no role.
    expect(JSON.stringify(second.body)).not.toMatch(
      /\b(hod|teacher|admin|exam_officer)\b/,
    );
  });

  it('two saves sent together from one read: exactly one is written', async () => {
    const read = await readRoles();

    const answers = await Promise.all([
      save({ roles: ['teacher'], expected_roles: read }),
      save({ roles: ['admin'], expected_roles: read }, SECOND_OWNER),
    ]);

    expect(answers.map((res) => res.status).sort()).toEqual([200, 409]);
    expect(storedRoles()).toHaveLength(1);
  });

  it('a dialog reopened while a save is pending cannot save what it read then', async () => {
    const read = await readRoles();
    let commit: () => void = () => undefined;
    holdCommit = new Promise((resolve) => (commit = resolve));
    const reached = new Promise<void>((resolve) => (held = resolve));
    // Removes admin; held open just before it commits.
    const pending = save({ roles: ['teacher'], expected_roles: read }).then(
      (res) => res,
    );
    await reached;

    const reopened = await readRoles();
    expect(reopened.sort()).toEqual(['admin', 'teacher']);
    commit();
    expect((await pending).status).toBe(200);

    const late = await save({
      roles: [...reopened, 'hod'],
      expected_roles: reopened,
    });

    expectStale(late);
    expect(storedRoles()).toEqual(['teacher']);
  });

  it('a role removed elsewhere while the dialog is open is not granted again', async () => {
    const read = await readRoles();
    const elsewhere = await save(
      { roles: ['teacher'], expected_roles: read },
      SECOND_OWNER,
    );
    expect(elsewhere.status).toBe(200);

    const res = await save({ roles: [...read, 'hod'], expected_roles: read });

    expectStale(res);
    expect(storedRoles()).toEqual(['teacher']);
  });

  it('a role granted by another route while the dialog is open is not removed', async () => {
    const read = await readRoles();
    await request(app.getHttpServer())
      .post('/user-roles')
      .set('x-actor', SECOND_OWNER)
      .send({ user_id: TARGET, role: 'exam_officer' })
      .expect(201);

    const res = await save({ roles: ['teacher'], expected_roles: read });

    expectStale(res);
    expect(storedRoles()).toEqual(['admin', 'exam_officer', 'teacher']);
  });

  it('PUT /:id/account refuses a stale set and leaves the profile untouched', async () => {
    const read = await readRoles();
    await save({ roles: ['teacher'], expected_roles: read }, SECOND_OWNER);

    const res = await save(
      { full_name: 'After', roles: read, expected_roles: read },
      OWNER,
      `/user-roles/${TARGET}/account`,
    );

    expectStale(res);
    expect(store.state.fullName).toBe('Before');
    expect(storedRoles()).toEqual(['teacher']);
  });

  it('the same save repeated is accepted and changes no role', async () => {
    const read = await readRoles();
    const body = { roles: ['teacher', 'hod'], expected_roles: read };
    expect((await save(body)).status).toBe(200);
    const writesAfterFirst = store.state.writes;

    const again = await save(body);

    expect(again.status).toBe(200);
    expect(store.state.writes).toBe(writesAfterFirst);
    expect(storedRoles()).toEqual(['hod', 'teacher']);
  });

  it('a save without the expected set is refused and writes nothing', async () => {
    const res = await save({ roles: ['teacher'] });
    const account = await save(
      { full_name: 'After', roles: ['teacher'] },
      OWNER,
      `/user-roles/${TARGET}/account`,
    );

    expect([res.status, account.status]).toEqual([400, 400]);
    expect(store.state.writes).toBe(0);
  });
});
