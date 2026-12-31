/**
 * Feature 77 FR-025 and FR-032 over HTTP through the university module's
 * controllers and guards. Replaced: the database, authentication and the
 * tertiary release fence (FR-047).
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import {
  campus,
  RESEARCHER,
  PROJECT,
  SIBLING_PROJECT,
  type Campus,
} from '../auth/role-grants/testing/authority-source.school-nomination.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { THESIS_READ_CAPABILITY } from './university-thesis-list.controller';
import { UniversityModule } from './university.module';

jest.mock('../common/family-route-admission.helper', () => ({
  ...jest.requireActual<object>('../common/family-route-admission.helper'),
  assertFamilyRouteAdmitted: jest.fn(),
}));
jest.setTimeout(300_000);
process.env.ENCRYPTION_KEY = 'x'.repeat(40);

const uuid = (n: number) => `40000000-0000-4000-8000-00000000002${n}`;
const DVC_READS = [
  '/university/dvc/stats',
  '/university/dvc/thesis',
  '/university/dvc/pending/thesis',
];

async function boot(db: unknown, user: object) {
  const module = await Test.createTestingModule({ imports: [UniversityModule] })
    .overrideProvider(PrismaService)
    .useValue(db)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          ...user,
        };
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

const server = (app: INestApplication) =>
  app.getHttpServer() as Parameters<typeof request>[0];

interface Statement {
  sql: string;
  values: unknown[];
}

const thesisRow = (n: number) => ({
  project_id: uuid(n),
  title: `Thesis ${n}`,
  first_name: 'Ama',
  last_name: 'Otieno',
  submitted_at: new Date('2026-01-02T10:00:00Z'),
  policy_zone: null,
  tenant_zone: 'UTC',
  has_result: false,
  has_examiner: false,
});

/** A person with a faculty in each school, and two theses to read. */
function dvcWorld(secondFactor = true) {
  const world = grantWorld({
    faculties: [
      { id: 'f1', tenant_id: TENANT, organization_id: SCHOOL },
      { id: 'f2', tenant_id: TENANT, organization_id: SIBLING },
    ],
  });
  const statements: Statement[] = [];
  world.db.$queryRaw = (query: Partial<Statement>) => {
    if (query?.sql?.includes('research_thesis_submissions')) {
      statements.push(query as Statement);
      return Promise.resolve(
        query.sql.includes('count(*)')
          ? [{ total: 2 }]
          : [thesisRow(1), thesisRow(2)],
      );
    }
    return Promise.resolve([
      {
        factor_id: 'f',
        elevated_at: secondFactor ? new Date() : null,
        principal_epoch: 0,
        has_verified_factor: true,
      },
    ]);
  };
  return { ...world, statements };
}

const granted = (world: GrantWorld) =>
  world.named(THESIS_READ_CAPABILITY, { tenant_id: TENANT });

describe('FR-025 DVC thesis reads behind the stored grant', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const statuses = async (
    world: ReturnType<typeof dvcWorld>,
    user: object = {},
  ) => {
    app = await boot(world.db, {
      sub: PERSON,
      tenant_id: TENANT,
      sessionId: 's',
      ...user,
    });
    const found: number[] = [];
    for (const path of DVC_READS)
      found.push((await request(server(app)).get(path)).status);
    return found;
  };

  it('FR-025-AC-THESIS-GRANT admits a holder, inside the granted school only', async () => {
    const world = dvcWorld();
    granted(world);
    app = await boot(world.db, {
      sub: PERSON,
      tenant_id: TENANT,
      sessionId: 's',
    });
    const stats = await request(server(app)).get(DVC_READS[0]);
    expect([stats.status, stats.body]).toEqual([
      200,
      expect.objectContaining({ faculties: 1, thesisSubmissions: 2 }),
    ]);
    for (const path of DVC_READS.slice(1)) {
      const page = await request(server(app)).get(`${path}?limit=1`);
      expect([page.status, page.body]).toEqual([
        200,
        {
          items: [expect.objectContaining({ id: uuid(1), title: 'Thesis 1' })],
          pagination: 'LIVE_KEYSET',
          next_cursor: expect.any(String),
        },
      ]);
      const next = await request(server(app)).get(
        `${path}?limit=1&cursor=${(page.body as { next_cursor: string }).next_cursor}`,
      );
      expect(next.status).toBe(200);
      expect((await request(server(app)).get(`${path}?limit=101`)).status).toBe(
        400,
      );
    }
    for (const statement of world.statements) {
      expect(statement.values).toContain(TENANT);
      expect(statement.values).toContainEqual([SCHOOL]);
    }
    // The research queue keeps its role door; theses have no other one.
    expect(
      (await request(server(app)).get('/university/dvc/pending/research'))
        .status,
    ).toBe(403);
  });

  const refusals: [string, (world: GrantWorld) => unknown][] = [
    ['no grant', () => undefined],
    [
      'a role label and no grant',
      (world) =>
        world.rows('user_roles').push({
          id: randomUUID(),
          user_id: PERSON,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          role: 'deputy_vice_chancellor',
        }),
    ],
    [
      'a grant of another tenant',
      (world) =>
        world.named(THESIS_READ_CAPABILITY, { tenant_id: OTHER_TENANT }),
    ],
    ['a revoked grant', (world) => world.revoke(granted(world))],
  ];
  it.each(refusals)(
    'FR-025-AC-THESIS-GRANT refuses %s on all three reads',
    async (_label, arrange) => {
      const world = dvcWorld();
      arrange(world);
      expect(await statuses(world)).toEqual([403, 403, 403]);
      expect(world.statements).toEqual([]);
    },
  );

  it('FR-025-AC-THESIS-GRANT refuses without the second factor', async () => {
    const world = dvcWorld(false);
    granted(world);
    expect(await statuses(world)).toEqual([403, 403, 403]);
    expect(world.statements).toEqual([]);
  });

  it('FR-025-AC-THESIS-GRANT refuses a support session', async () => {
    const world = dvcWorld();
    granted(world);
    expect(
      await statuses(world, {
        actorSub: 'support-agent',
        impersonationSessionId: 'imp',
      }),
    ).toEqual([403, 403, 403]);
    expect(world.statements).toEqual([]);
  });

  it('FR-025-AC-THESIS-GRANT answers not-found for a named sibling school', async () => {
    const world = dvcWorld();
    granted(world);
    app = await boot(world.db, {
      sub: PERSON,
      tenant_id: TENANT,
      sessionId: 's',
    });
    for (const path of DVC_READS)
      expect(
        (await request(server(app)).get(`${path}?organizationId=${SIBLING}`))
          .status,
      ).toBe(404);
    expect(world.statements).toEqual([]);
  });
});

describe('FR-032 a student submits a thesis', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  function arrange() {
    const at = campus();
    const written: Record<string, unknown>[] = [];
    Object.assign(at.db, {
      $queryRaw: () => Promise.resolve([]),
      research_thesis_submissions: {
        findFirst: () => Promise.resolve(null),
        create: ({ data }: { data: Record<string, unknown> }) => {
          const row = { id: uuid(9), created_at: new Date(), ...data };
          written.push(row);
          return Promise.resolve(row);
        },
      },
    });
    at.db.profiles.rows.push({
      id: RESEARCHER,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
    });
    at.db.user_roles.rows.push({
      id: 'student-role',
      user_id: RESEARCHER,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      role: 'student',
    });
    return { at, written };
  }

  const submit = async (
    at: Campus,
    project: string,
    user: object = {},
  ): Promise<number> => {
    app = await boot(at.prisma, {
      sub: RESEARCHER,
      tenant_id: TENANT,
      ...user,
    });
    const res = await request(server(app))
      .post(`/university/research/${project}/submissions`)
      .send({ intent_id: randomUUID(), content_digest: 'a'.repeat(64) });
    return res.status;
  };

  it('FR-032-AC-SUBMIT admits the student of the project', async () => {
    const { at, written } = arrange();
    expect(await submit(at, PROJECT)).toBe(201);
    expect(written).toEqual([
      expect.objectContaining({ tenant_id: TENANT, project_id: PROJECT }),
    ]);
  });

  it('FR-032-AC-SUBMIT refuses another student', async () => {
    const { at, written } = arrange();
    at.research.students.rows[0].profile_id = PERSON;
    expect(await submit(at, PROJECT)).toBe(403);
    expect(written).toEqual([]);
  });

  it('FR-032-AC-SUBMIT finds no project of a sibling school', async () => {
    const { at, written } = arrange();
    expect(await submit(at, SIBLING_PROJECT)).toBe(404);
    expect(written).toEqual([]);
  });

  it('FR-032-AC-SUBMIT refuses a support session', async () => {
    const { at, written } = arrange();
    expect(
      await submit(at, PROJECT, {
        actorSub: 'support-agent',
        impersonationSessionId: 'imp',
      }),
    ).toBe(403);
    expect(written).toEqual([]);
  });
});
