/**
 * Feature 31 FR-041 (BP-ATTENDANCE-COMMIT-001): a class or section teacher is
 * one only while their staff record in that school is live. Every case posts to
 * the mounted commit route (or reads the mounted class list) with the real
 * sign-in and capability guards; the holder has grant rows only, no role label.
 */
import { generateKeyPairSync } from 'node:crypto';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { sign } from 'jsonwebtoken';
import request = require('supertest');
import { table } from '../auth/role-grants/role-grants.spec-helper';
import { SupabaseStrategy } from '../auth/supabase.strategy';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { matches } from '../common/testing/in-memory-where';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import {
  COHORT,
  commitDto,
  commitHarness,
  INTENT,
  MARKS,
  ORG,
  POLICY,
  SESSION,
  sessionRow,
  TENANT,
} from './attendance-commit-fixture.spec-helper';
import { AttendanceConfiguredCommitController } from './attendance-configured-commit.controller';
import { AttendanceConfiguredCommitService } from './attendance-configured-commit.service';
import { AttendanceMarkableClassesController } from './attendance-markable-classes.controller';
import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';

type Row = Record<string, unknown>;

const SIBLING = '22222222-2222-4222-8222-2222222222bb';
const SIBLING_COHORT = '33333333-3333-4333-8333-3333333333bb';
const TEACHER = '44444444-4444-4444-8444-4444444444aa';
const STAFF = '40000000-0000-4000-8000-000000000001';

const staffRow = (over: Row = {}): Row => ({
  id: STAFF,
  tenant_id: TENANT,
  organization_id: ORG,
  user_id: TEACHER,
  profile_id: TEACHER,
  deleted_at: null,
  employment_status: 'active',
  termination_date: null,
  resignation_date: null,
  contract_end_date: null,
  ...over,
});

/**
 * The teacher is named on a section of [sectionClass]; no class-level name.
 * With [timetableOnly] they are named nowhere and hold a timetable entry.
 */
function world(
  staff: Row,
  sessionCohort = COHORT,
  sectionClass = COHORT,
  timetableOnly = false,
) {
  const harness = commitHarness();
  harness.reset();
  harness.prisma.attendance_sessions.findFirst.mockResolvedValue(
    sessionRow({ cohort_id: sessionCohort }),
  );
  const classes = [
    { id: COHORT, organization_id: ORG },
    { id: SIBLING_COHORT, organization_id: SIBLING },
  ].map((row) => ({
    ...row,
    tenant_id: TENANT,
    name: 'Form',
    code: null,
    capacity: null,
    class_teacher_id: null,
    academic_years: { tenant_id: TENANT, is_current: true },
  }));
  const read = (rows: Row[]) => ({
    findFirst: jest.fn(
      async ({ where }: { where: Row }) =>
        rows.find((row) => matches(row, where)) ?? null,
    ),
    findMany: jest.fn(async ({ where }: { where: Row }) =>
      rows.filter((row) => matches(row, where)),
    ),
  });
  return {
    harness,
    data: {
      ...harness.prisma,
      classes: {
        ...read(classes),
        // The list filters on the academic year relation as well.
        findMany: jest.fn(async ({ where }: { where: Row }) => {
          const { academic_years: _year, ...rest } = where;
          return classes.filter((row) => matches(row, rest));
        }),
      },
      staff: read([staff]),
      class_sections: read([
        {
          id: 'section-1',
          tenant_id: TENANT,
          class_id: sectionClass,
          class_teacher_id: timetableOnly ? null : STAFF,
        },
      ]),
      class_subjects: { findMany: jest.fn(async () => []) },
      timetable_entries: {
        findMany: jest.fn(async () =>
          timetableOnly
            ? [
                {
                  class_section_id: 'section-1',
                  subject_id: 'subject-1',
                  class_sections: {
                    id: 'section-1',
                    class_id: sectionClass,
                    classes: { organization_id: ORG, class_teacher_id: null },
                  },
                  subjects: { id: 'subject-1' },
                },
              ]
            : [],
        ),
      },
      access_grants: table(
        [
          {
            id: 'grant-1',
            tenant_id: TENANT,
            scope_kind: 'SCHOOL',
            organization_id: ORG,
            principal_id: TEACHER,
            role: 'teacher',
            status: 'ACTIVE',
            effective_from: new Date('2026-01-01T00:00:00Z'),
            effective_to: null,
          },
        ],
        [],
      ),
      access_grant_revocations: table([], []),
      organizations: table(
        [ORG, SIBLING].map((id) => ({
          id,
          tenant_id: TENANT,
          type: 'school',
          is_active: true,
          archived_at: null,
        })),
        [],
      ),
      schools: table([], []),
      user_roles: table([], []),
      // What sign-in reads about an ordinary live account.
      profiles: {
        findUnique: jest.fn(async () => ({
          id: TEACHER,
          tenant_id: TENANT,
          organization_id: ORG,
          status: 'active',
          must_change_password: false,
        })),
        updateMany: jest.fn(async () => ({ count: 1 })),
      },
      public_users: {
        findFirst: jest.fn(async () => ({
          status: 'active',
          deleted_at: null,
          tenant_id: TENANT,
        })),
      },
      tenants: {
        findUnique: jest.fn(async () => ({
          id: TENANT,
          status: 'active',
          is_active: true,
          timezone: 'Africa/Nairobi',
          settings: {},
        })),
        findFirst: jest.fn(async () => ({
          id: TENANT,
          is_active: true,
          timezone: 'Africa/Nairobi',
          settings: {},
        })),
      },
      tenant_security_settings: {
        findUnique: jest.fn(async () => ({ require_mfa: false })),
      },
      // A write is admitted only for a tenant that is not archived.
      tenant_lifecycle_transitions: {
        findFirst: jest.fn(async () => null),
        findMany: jest.fn(async () => []),
      },
      user_mfa: { findFirst: jest.fn(async () => null) },
      user_sessions: {
        findFirst: jest.fn(async () => null),
        findMany: jest.fn(async () => []),
        upsert: jest.fn(async () => ({})),
        create: jest.fn(async () => ({})),
        updateMany: jest.fn(async () => ({ count: 0 })),
      },
      $queryRaw: jest.fn(async () => []),
      $executeRaw: jest.fn(async () => 1),
    },
  };
}

const ISSUER_URL = 'https://class-teacher-spec.supabase.co';
const signing = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const jwk = {
  ...signing.publicKey.export({ format: 'jwk' }),
  kid: 'class-teacher',
  alg: 'ES256',
};

const bearer = () =>
  `Bearer ${sign(
    { sub: TEACHER, session_id: 'session-1', role: 'authenticated' },
    signing.privateKey,
    {
      algorithm: 'ES256',
      keyid: 'class-teacher',
      issuer: `${ISSUER_URL}/auth/v1`,
      audience: 'authenticated',
      expiresIn: 600,
    },
  )}`;

async function ask(data: object, call: 'commit' | 'list') {
  const module = await Test.createTestingModule({
    controllers: [
      AttendanceConfiguredCommitController,
      AttendanceMarkableClassesController,
    ],
    providers: [
      AttendanceConfiguredCommitService,
      AttendanceMarkableClassesService,
      SupabaseStrategy,
      { provide: PrismaService, useValue: data },
      { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    ],
  }).compile();
  const app = module.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  try {
    const server = request(app.getHttpServer());
    const sent =
      call === 'list'
        ? server.get('/attendance/markable-classes')
        : server
            .post(`/attendance/configured-sessions/${SESSION}/commits`)
            .send(
              JSON.parse(
                JSON.stringify(
                  commitDto({
                    intent_id: INTENT,
                    policy_version_id: POLICY,
                    marks: MARKS,
                  }),
                ),
              ),
            );
    return await sent.set('Authorization', bearer());
  } finally {
    await app.close();
  }
}

const saved = { ...process.env };
beforeAll(() => {
  process.env.ENCRYPTION_KEY = 'class-teacher-spec-root-0123456789abcdef';
  process.env.SUPABASE_URL = ISSUER_URL;
  delete process.env.SUPABASE_JWT_SECRET;
  jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => new Response(JSON.stringify({ keys: [jwk] })));
});
afterAll(() => {
  process.env = { ...saved };
  jest.restoreAllMocks();
});

const YESTERYEAR = new Date('2026-01-01T00:00:00Z');

describe('FR-041 a class teacher is one only while their staff record is live', () => {
  it('BP-ATTENDANCE-COMMIT-001 FR-041: admits a named section teacher who holds grant rows only', async () => {
    const { data, harness } = world(staffRow());
    const response = await ask(data, 'commit');
    expect(response.status).toBe(201);
    expect(harness.tx.attendance_commits.create).toHaveBeenCalledTimes(1);
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-039: lists a class held by timetable only, and admits the commit the offline replay sends for it', async () => {
    const { data, harness } = world(staffRow(), COHORT, COHORT, true);
    const listed = (await ask(data, 'list')).body.data.data as Row[];
    expect(listed.map((row) => row.id)).toEqual([COHORT]);
    expect((await ask(data, 'commit')).status).toBe(201);
    expect(harness.tx.attendance_commits.create).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['removed', { deleted_at: YESTERYEAR }],
    ['terminated', { employment_status: 'terminated' }],
    ['past the termination date', { termination_date: YESTERYEAR }],
    ['past the resignation date', { resignation_date: YESTERYEAR }],
    ['past the contract end', { contract_end_date: YESTERYEAR }],
  ])('BP-ATTENDANCE-COMMIT-001 FR-041: refuses the same person once their staff record is %s', async (_name, ended) => {
    const { data, harness } = world(staffRow(ended));
    expect((await ask(data, 'commit')).status).toBe(403);
    expect(harness.tx.attendance_commits.create).not.toHaveBeenCalled();
    expect((await ask(data, 'list')).body.data.data).toEqual([]);
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-041: refuses the class teacher of a sibling school section', async () => {
    const { data, harness } = world(
      staffRow({ organization_id: SIBLING }),
      SIBLING_COHORT,
      SIBLING_COHORT,
    );
    expect((await ask(data, 'commit')).status).toBe(403);
    expect(harness.tx.attendance_commits.create).not.toHaveBeenCalled();
  });

  it('BP-ATTENDANCE-COMMIT-001 FR-041: refuses a staff record of another school named on this school section', async () => {
    const { data, harness } = world(staffRow({ organization_id: SIBLING }));
    expect((await ask(data, 'commit')).status).toBe(403);
    expect(harness.tx.attendance_commits.create).not.toHaveBeenCalled();
    expect((await ask(data, 'list')).body.data.data).toEqual([]);
  });
});
