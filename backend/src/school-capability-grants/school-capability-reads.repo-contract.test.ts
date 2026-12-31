/**
 * Feature 30 FR-095 to FR-097 (AS-CG4, AS-CG5), on the replayed migration
 * chain: each request is HTTP through the real controller, path guard,
 * validation pipe and Prisma client. The only stand-in is SupabaseGuard, which
 * sets the signed-in principal.
 */
import { createHash, randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import { SCHOOL_CAPABILITIES } from '../auth/role-grants/school-capability.catalogue';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../release-authority/testing/release-authority-pglite.fixtures';
import { SchoolCapabilityReadsModule } from './school-capability-reads.module';

jest.setTimeout(180_000);

const saved = { ...process.env };
// The list cursor is signed with the server key; this value is a fixture.
const env = { ENCRYPTION_KEY: 'list-cursor-fixture-key-32-characters!!' };

const DAY = 86_400_000;
let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
let acting = {
  userId: '',
  tenantId: '',
  actorSub: undefined as string | undefined,
};

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  const root = resolve(__dirname, '../../..');
  process.env.MIGRATIONS_DIR = resolve(root, 'supabase/migrations');
  process.env.PGLITE_REPLAY_MODULE = resolve(
    root,
    'scripts/lib/pglite-whole-chain-replay.mjs',
  );
  Object.assign(process.env, env);
  db = await startReleaseAuthorityDb('boot-sign-in');
  prisma = db.prisma;
  const module = await Test.createTestingModule({
    imports: [SchoolCapabilityReadsModule],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        Object.assign(context.switchToHttp().getRequest(), {
          user: {
            sub: acting.userId,
            tenant_id: acting.tenantId,
            actorSub: acting.actorSub,
          },
        });
        return true;
      },
    })
    .compile();
  app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});
afterAll(async () => {
  await app.close();
  await db.stop();
  jest.restoreAllMocks();
  process.env = saved;
});

const sha = (text: string) => createHash('sha256').update(text).digest('hex');

async function profile(tenantId: string, name: string): Promise<string> {
  const id = randomUUID();
  const email = `${id}@fixture.example`;
  await prisma.$executeRaw`
    INSERT INTO auth.users (id, email, email_confirmed_at)
    VALUES (${id}::uuid, ${email}, now())`;
  await prisma.profiles.create({
    data: {
      id,
      tenant_id: tenantId,
      email,
      full_name: name,
      status: 'active',
    },
  });
  await prisma.public_users.create({
    data: {
      id,
      tenant_id: tenantId,
      email,
      first_name: 'Fixture',
      last_name: 'Person',
    },
  });
  return id;
}

interface Stored {
  role: 'school_administrator' | 'teacher' | null;
  operations: string[];
}

async function grantRow(
  tenantId: string,
  organizationId: string,
  principalId: string,
  stored: Stored,
): Promise<string> {
  const id = randomUUID();
  const key = sha(`${id}:${principalId}`);
  await prisma.access_grants.create({
    data: {
      id,
      tenant_id: tenantId,
      scope_kind: 'SCHOOL',
      organization_id: organizationId,
      principal_id: principalId,
      role: stored.role,
      operations: stored.operations,
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition:
        stored.role === 'school_administrator' ? 'REQUIRED' : 'NONE',
      effective_from: new Date(Date.now() - DAY),
      effective_to: stored.role === null ? new Date(Date.now() + DAY) : null,
      status: 'ACTIVE',
      version: 1,
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: key,
      grant_key: key,
    },
  });
  return id;
}

const staffRole = (t: string, s: string, p: string) =>
  grantRow(t, s, p, {
    role: 'teacher',
    operations: [...ROLE_CAPABILITIES.teacher],
  });
const adminRole = (t: string, s: string, p: string) =>
  grantRow(t, s, p, {
    role: 'school_administrator',
    operations: [...ROLE_CAPABILITIES.school_administrator],
  });
const named = (t: string, s: string, p: string, capability: string) =>
  grantRow(t, s, p, { role: null, operations: [capability] });

async function world() {
  const tenantId = randomUUID();
  await prisma.tenants.create({
    data: {
      id: tenantId,
      name: 'Fixture Group',
      type: 'group',
      slug: `t-${tenantId}`,
      status: 'active',
      country_code: 'KE',
    },
  });
  const school = () =>
    prisma.$transaction(async (tx) => {
      const organization = await tx.organizations.create({
        data: {
          tenant_id: tenantId,
          name: 'Leaf',
          type: 'school',
          is_active: true,
        },
      });
      await tx.schools.create({
        data: {
          tenant_id: tenantId,
          organization_id: organization.id,
          name: 'Leaf',
          type: 'secondary',
        },
      });
      return organization.id;
    });
  const a = await school();
  const b = await school();
  const admin = await profile(tenantId, 'Admin Of A');
  await adminRole(tenantId, a, admin);
  const adminB = await profile(tenantId, 'Admin Of B');
  await adminRole(tenantId, b, adminB);
  const staff = await profile(tenantId, 'Amina Staff');
  await staffRole(tenantId, a, staff);
  const staffB = await profile(tenantId, 'Bako Sibling');
  await staffRole(tenantId, b, staffB);
  // A person who holds only a role label at A is not staff (FR-072).
  const labelled = await profile(tenantId, 'Label Only');
  await prisma.user_roles.create({
    data: {
      user_id: labelled,
      tenant_id: tenantId,
      organization_id: a,
      role: 'teacher',
    },
  });
  const grant = await named(tenantId, a, staff, 'department.read');
  const sibling = await named(tenantId, b, staffB, 'department.read');
  return {
    tenantId,
    a,
    b,
    admin,
    adminB,
    staff,
    staffB,
    labelled,
    grant,
    sibling,
  };
}
type World = Awaited<ReturnType<typeof world>>;

const signedIn = (userId: string, tenantId: string, actorSub?: string) => {
  acting = { userId, tenantId, actorSub };
};
const read = (school: string, path: string) =>
  request(app.getHttpServer()).get(
    `/access/schools/${school}/capabilities/${path}`,
  );

describe('who may read the screen lists (AS-CG4)', () => {
  let w: World;
  beforeAll(async () => {
    w = await world();
  });

  it.each(['catalogue', 'grants', 'people'])(
    'admits the administrator of the school to %s',
    async (path) => {
      signedIn(w.admin, w.tenantId);
      await read(w.a, path).expect(200);
    },
  );

  it.each(['catalogue', 'grants', 'people'])(
    'refuses %s to everyone else and names nothing of the school',
    async (path) => {
      const foreign = await world();
      const callers: Array<[string, string, string | undefined]> = [
        [w.adminB, w.tenantId, undefined],
        [w.staff, w.tenantId, undefined],
        [w.admin, w.tenantId, w.staff],
      ];
      for (const [userId, tenantId, actorSub] of callers) {
        signedIn(userId, tenantId, actorSub);
        const res = await read(w.a, path).expect(403);
        expect(res.body.code).toBe('CAPABILITY_GRANT_ISSUER_REQUIRED');
        expect(JSON.stringify(res.body)).not.toContain(w.staff);
      }
      // Another tenant's school does not exist for this caller.
      signedIn(foreign.admin, foreign.tenantId);
      const missing = await read(w.a, path).expect(404);
      expect(JSON.stringify(missing.body)).not.toContain(w.staff);
    },
  );
});

describe('the catalogue list (FR-095)', () => {
  it('pages every catalogued capability once with its words and pairs', async () => {
    const w = await world();
    signedIn(w.admin, w.tenantId);
    const items: Array<Record<string, unknown>> = [];
    let cursor: string | null = null;
    do {
      const query: string = cursor ? `catalogue?cursor=${cursor}` : 'catalogue';
      const res = await read(w.a, query).expect(200);
      expect(res.body.pagination).toBe('LIVE_KEYSET');
      expect(res.body.items.length).toBeLessThanOrEqual(100);
      items.push(...res.body.items);
      cursor = res.body.next_cursor;
    } while (cursor);
    expect(items.map((item) => item.capability)).toEqual(
      Object.keys(SCHOOL_CAPABILITIES).sort(),
    );
    const prepare = items.find((item) => item.capability === 'payroll.prepare');
    expect(prepare).toEqual({
      capability: 'payroll.prepare',
      label: expect.any(String),
      group: expect.any(String),
      second_factor: SCHOOL_CAPABILITIES['payroll.prepare'].mfa,
      forbidden_beside: expect.arrayContaining(['payroll.approve']),
    });
    await read(w.a, 'catalogue?limit=101').expect(400);
  });
});

describe('the named grants list (FR-096, AS-CG5)', () => {
  it('lists the school named grants only, with names and state', async () => {
    const w = await world();
    await prisma.access_grant_revocations.create({
      data: {
        tenant_id: w.tenantId,
        organization_id: w.a,
        grant_id: await named(w.tenantId, w.a, w.staff, 'department.manage'),
        revoked_by: w.admin,
        revoked_at: new Date(),
        intent_id: randomUUID(),
        request_digest: sha('withdrawal'),
        reason: 'Left the office',
      },
    });
    signedIn(w.admin, w.tenantId);
    const res = await read(w.a, 'grants').expect(200);
    const rows = res.body.items as Array<Record<string, unknown>>;
    expect(rows.map((row) => row.capability).sort()).toEqual([
      'department.manage',
      'department.read',
    ]);
    expect(rows.find((row) => row.id === w.grant)).toEqual({
      id: w.grant,
      capability: 'department.read',
      person_id: w.staff,
      person_name: 'Amina Staff',
      granted_by: expect.any(String),
      granted_by_name: null,
      effective_from: expect.any(String),
      effective_to: expect.any(String),
      state: 'ACTIVE',
      withdrawn_at: null,
      withdrawal_reason: null,
    });
    expect(
      rows.find((row) => row.capability === 'department.manage'),
    ).toMatchObject({
      state: 'WITHDRAWN',
      withdrawal_reason: 'Left the office',
    });
    expect(JSON.stringify(res.body)).not.toContain(w.sibling);
    const one = await read(w.a, `grants?person_id=${w.staffB}`).expect(200);
    expect(one.body.items).toEqual([]);
  });

  it('binds the cursor to the school, the list and the filter', async () => {
    const w = await world();
    await named(w.tenantId, w.a, w.staff, 'department.manage');
    signedIn(w.admin, w.tenantId);
    const first = await read(w.a, 'grants?limit=1').expect(200);
    const cursor = first.body.next_cursor as string;
    const next = await read(w.a, `grants?limit=1&cursor=${cursor}`).expect(200);
    expect(next.body.items[0].id).not.toBe(first.body.items[0].id);
    await read(w.a, `grants?person_id=${w.staff}&cursor=${cursor}`).expect(400);
    await read(w.a, `people?cursor=${cursor}`).expect(400);
    signedIn(w.adminB, w.tenantId);
    await read(w.b, `grants?cursor=${cursor}`).expect(400);
    await read(w.b, `grants?cursor=${w.grant}`).expect(400);
  });
});

describe('the grantable people list (FR-097, AS-CG5)', () => {
  it('lists live staff of the school, without the caller', async () => {
    const w = await world();
    signedIn(w.admin, w.tenantId);
    const res = await read(w.a, 'people').expect(200);
    expect(res.body.items).toEqual([
      { id: w.staff, display_name: 'Amina Staff' },
    ]);
    const searched = await read(w.a, 'people?q=amin').expect(200);
    expect(searched.body.items).toHaveLength(1);
    const none = await read(w.a, 'people?q=bako').expect(200);
    expect(none.body.items).toEqual([]);
  });

  it('FR-073 (BP-GRANT-ISSUE-001): the approver picker of school A never lists a person who is staff only at school B', async () => {
    const w = await world();
    signedIn(w.admin, w.tenantId);
    const atA = await read(w.a, 'people').expect(200);
    expect(atA.body.items).toEqual([
      { id: w.staff, display_name: 'Amina Staff' },
    ]);
    const byName = await read(w.a, 'people?q=bako').expect(200);
    expect(byName.body.items).toEqual([]);
    // The same person is listed at their own school: the fixture holds them.
    signedIn(w.adminB, w.tenantId);
    const atB = await read(w.b, 'people').expect(200);
    expect(atB.body.items).toEqual([
      { id: w.staffB, display_name: 'Bako Sibling' },
    ]);
  });
});
