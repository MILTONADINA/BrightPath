/**
 * Feature 01 FR-022 (BP-GRADE-PUBLICATION-LIST-AC-001), over HTTP: the real
 * module's controllers, guard and services, a person who holds only stored
 * access grants (no user_roles row), and the real selection SQL run in
 * PostgreSQL (PGlite). Only the identity step and the row hydration are stand-ins.
 */
import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import request = require('supertest');
import {
  ADMIN,
  SCHOOL_A,
  SCHOOL_A2,
  STAFF,
  TENANT_A,
  grantStoreFake,
  seedGrant,
  table,
} from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicPublicationModule } from './academic-publication.module';

const PATH = '/academic-publication/grades/awaiting-publication';
const OTHER_TENANT = '0b000000-0000-4000-8000-00000000000b';
const SUBJECT = '55555555-5555-4555-8555-555555555555';
const DEFINED = '33333333-3333-4333-8333-333333333333';
const RECORD = '66666666-6666-4666-8666-666666666666';
const uuid = (n: number) =>
  `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`;

function version(
  n: number,
  learner: number,
  number: number,
  state: string,
  extra: Record<string, unknown> = {},
) {
  return {
    id: uuid(n),
    tenant_id: TENANT_A,
    organization_id: SCHOOL_A,
    assessment_id: DEFINED,
    learner_id: uuid(1000 + learner),
    version: number,
    state,
    source: 'PORTAL',
    value: new Prisma.Decimal('12'),
    max_value: new Prisma.Decimal('20'),
    base_version: null,
    supersedes_version_id: null,
    correction_of_version_id: null,
    appeal_id: null,
    reason: null,
    acted_by: STAFF,
    acted_at: new Date('2026-11-01T08:00:00Z'),
    ...extra,
  };
}

const ROWS = [
  // Learner 1: approved first version -> listed.
  version(1, 1, 1, 'SUBMITTED'),
  version(2, 1, 2, 'APPROVED'),
  // Learner 2: approved, then published -> moved on, absent.
  version(3, 2, 1, 'APPROVED'),
  version(4, 2, 2, 'PUBLISHED'),
  // Learner 3: published, corrected, the correction approved -> listed.
  version(5, 3, 1, 'PUBLISHED'),
  version(6, 3, 2, 'APPROVED'),
  // Learners 4 to 6: never approved or no longer approved -> absent.
  version(7, 4, 1, 'SUBMITTED'),
  version(8, 5, 1, 'WITHDRAWN'),
  version(9, 6, 1, 'REJECTED'),
  // An older assessment record of the same school -> listed.
  version(10, 7, 1, 'APPROVED', { assessment_id: RECORD }),
  // Sibling school and another tenant -> absent.
  version(11, 8, 1, 'APPROVED', { organization_id: SCHOOL_A2 }),
  version(12, 9, 1, 'APPROVED', { tenant_id: OTHER_TENANT }),
];

function selectIds(query: Prisma.Sql) {
  const steps = [
    {
      sql: `CREATE TABLE public.grade_versions (
        id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL,
        assessment_id uuid NOT NULL, learner_id uuid NOT NULL,
        version integer NOT NULL, state text NOT NULL)`,
    },
    ...ROWS.map((r) => ({
      sql: 'INSERT INTO public.grade_versions VALUES ($1,$2,$3,$4,$5,$6,$7)',
      values: [
        r.id,
        r.tenant_id,
        r.organization_id,
        r.assessment_id,
        r.learner_id,
        r.version,
        r.state,
      ],
    })),
    { sql: query.text, values: query.values },
  ];
  const results = JSON.parse(
    execFileSync(
      process.execPath,
      [join(__dirname, '../queues/scale-pglite-runner.mjs')],
      {
        input: JSON.stringify(steps),
        cwd: join(__dirname, '../..'),
      },
    ).toString(),
  ) as { rows?: { id: string }[]; error?: string }[];
  const failed = results.find((r) => r.error);
  if (failed) throw new Error(failed.error);
  return results.at(-1)?.rows ?? [];
}

async function appOver(principal: string) {
  const db = grantStoreFake();
  seedGrant(db, {
    principal_id: ADMIN,
    effective_from: new Date(Date.now() - 3_600_000),
  });
  db.profiles.rows.forEach((row) => (row.organization_id = SCHOOL_A));
  const scoped = { tenant_id: TENANT_A, organization_id: SCHOOL_A };
  const prisma = Object.assign(db, {
    user_roles: table([], []),
    grade_versions: table(ROWS, []),
    assessment_definitions: table(
      [{ id: DEFINED, component_key: 'CAT 1', subject_id: SUBJECT, ...scoped }],
      [],
    ),
    assessments: table(
      [{ id: RECORD, name: 'Midterm', subject_id: SUBJECT, ...scoped }],
      [],
    ),
    students: table(
      [
        {
          id: uuid(1001),
          profiles: { full_name: 'Amina Otieno' },
          admission_number: 'A-1',
          deleted_at: null,
          ...scoped,
        },
        {
          id: uuid(1003),
          profiles: { full_name: 'Sibling School Learner' },
          admission_number: 'B-1',
          deleted_at: null,
          tenant_id: TENANT_A,
          organization_id: SCHOOL_A2,
        },
      ],
      [],
    ),
    subjects: table(
      [{ id: SUBJECT, tenant_id: TENANT_A, name: 'Mathematics' }],
      [],
    ),
    $queryRaw: jest.fn((query: Prisma.Sql) =>
      Promise.resolve(selectIds(query)),
    ),
  });
  const moduleRef = await Test.createTestingModule({
    controllers: Reflect.getMetadata('controllers', AcademicPublicationModule),
    providers: [
      ...Reflect.getMetadata('providers', AcademicPublicationModule),
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .useMocker(() => ({}))
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: principal,
          tenant_id: TENANT_A,
        };
        return true;
      },
    })
    .compile();
  const app: INestApplication = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
  await app.init();
  const get = (query: object = {}) =>
    request(app.getHttpServer() as never)
      .get(PATH)
      .query(query);
  return { app, get, prisma };
}

interface Page {
  items: {
    assessment_name: string;
    subject_name: string;
    version: Record<string, unknown>;
  }[];
  next_cursor: string | null;
}

// Each selection starts a PostgreSQL (PGlite) child process.
jest.setTimeout(30_000);

describe('BP-GRADE-PUBLISH-001 FR-022 approved, unpublished versions over the real route', () => {
  it('lists for a grant-only publisher exactly the approved newest versions of their school', async () => {
    const { app, get } = await appOver(ADMIN);
    const response = await get();
    expect(response.status).toBe(200);
    const body = response.body as Page;
    expect(body.items.map((i) => i.version.id)).toEqual([
      uuid(2),
      uuid(6),
      uuid(10),
    ]);
    expect(body.items[0]).toMatchObject({
      assessment_name: 'CAT 1',
      subject_name: 'Mathematics',
      version: { state: 'APPROVED', value: '12', max_value: '20', version: 2 },
    });
    expect(body.items[2].assessment_name).toBe('Midterm');
    expect(body.next_cursor).toBeNull();
    await app.close();
  });

  it('BP-GRADE-PUBLICATION-LIST-001 names the learner of the school, and no learner outside it', async () => {
    const { app, get } = await appOver(ADMIN);
    const body = (await get()).body as {
      items: { learner_name: string | null; version: { learner_id: string } }[];
    };
    const named = new Map(
      body.items.map((i) => [i.version.learner_id, i.learner_name]),
    );
    expect(named.get(uuid(1001))).toBe('Amina Otieno');
    expect(named.get(uuid(1003))).toBeNull();
    await app.close();
  });

  it('pages by keyset and refuses a page over 100', async () => {
    const { app, get } = await appOver(ADMIN);
    const first = (await get({ limit: 2 })).body as Page;
    expect(first.items.map((i) => i.version.id)).toEqual([uuid(2), uuid(6)]);
    expect(first.next_cursor).toBe(uuid(6));
    const second = (await get({ limit: 2, cursor: first.next_cursor }))
      .body as Page;
    expect(second.items.map((i) => i.version.id)).toEqual([uuid(10)]);
    expect(second.next_cursor).toBeNull();
    expect((await get({ limit: 101 })).status).toBe(400);
    await app.close();
  });

  it('refuses a person without the publish grant before any grade read', async () => {
    const { app, get, prisma } = await appOver(STAFF);
    expect((await get()).status).toBe(403);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    await app.close();
  });
});
