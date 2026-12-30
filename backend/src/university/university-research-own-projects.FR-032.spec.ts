/**
 * Feature 77 FR-032: the student's own research projects, over HTTP through the
 * university module's providers and guards. Replaced: the database,
 * authentication (the global validation pipe is production's) and the tertiary release fence (FR-047). The caller's school
 * rows are a role label (`student`): a role-label case, not grant admission.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  campus,
  type Campus,
} from '../auth/role-grants/testing/authority-source.school-nomination.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityModule } from './university.module';
import {
  FOREIGN,
  OTHER,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';

jest.mock('../common/family-route-admission.helper', () => ({
  ...jest.requireActual<object>('../common/family-route-admission.helper'),
  assertFamilyRouteAdmitted: jest.fn(),
}));
jest.setTimeout(300_000);

const PATH = '/university/research/own/projects';
const STUDENT_USER = OTHER;
const id = (n: number) => `40000000-0000-4000-8000-00000000001${n}`;

interface Project {
  id: string;
  title: string;
  tenant: string;
  student: string;
  school: string;
}

const PROJECTS: Project[] = [
  {
    id: id(1),
    title: 'Mine one',
    tenant: TENANT,
    student: 'me',
    school: SCHOOL,
  },
  {
    id: id(2),
    title: 'Mine two',
    tenant: TENANT,
    student: 'me',
    school: SCHOOL,
  },
  {
    id: id(3),
    title: 'Classmate',
    tenant: TENANT,
    student: 'x',
    school: SCHOOL,
  },
  {
    id: id(4),
    title: 'Sibling',
    tenant: TENANT,
    student: 'me',
    school: SIBLING,
  },
  {
    id: id(5),
    title: 'Foreign',
    tenant: FOREIGN,
    student: 'me',
    school: SCHOOL,
  },
];

interface Where {
  tenant_id: string;
  id?: { gt: string };
  student_program_enrollments: {
    is: {
      tenant_id: string;
      student_id: string;
      programs: {
        is: { tenant_id: string; organization_id?: { in: string[] } };
      };
    };
  };
}

function arrange(withStudent = true): Campus {
  const at = campus();
  at.db.user_roles.rows.push({
    id: 'student-role',
    user_id: STUDENT_USER,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    role: 'student',
  });
  if (withStudent)
    at.research.students.rows.push({
      id: 'me',
      tenant_id: TENANT,
      profile_id: STUDENT_USER,
      deleted_at: null,
    });
  Object.assign(at.db, {
    research_projects: {
      findMany: ({ where, take }: { where: Where; take: number }) => {
        const enrolment = where.student_program_enrollments.is;
        const schools = enrolment.programs.is.organization_id?.in;
        return Promise.resolve(
          PROJECTS.filter(
            (row) =>
              row.tenant === where.tenant_id &&
              row.tenant === enrolment.tenant_id &&
              row.tenant === enrolment.programs.is.tenant_id &&
              row.student === enrolment.student_id &&
              (!schools || schools.includes(row.school)) &&
              (!where.id || row.id > where.id.gt),
          )
            .slice(0, take)
            .map((row) => ({ id: row.id, title: row.title })),
        );
      },
    },
  });
  return at;
}

/** The university module's own routes; authentication supplies the session. */
async function boot(at: Campus) {
  const module = await Test.createTestingModule({ imports: [UniversityModule] })
    .overrideProvider(PrismaService)
    .useValue(at.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: STUDENT_USER,
          tenant_id: TENANT,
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

describe('GET /university/research/own/projects (FR-032)', () => {
  let app: INestApplication | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  const read = async (at: Campus, query = '') => {
    app = await boot(at);
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    return request(server).get(`${PATH}${query}`);
  };

  it("lists only the caller's own projects of their school", async () => {
    const res = await read(arrange());
    expect([res.status, res.body]).toEqual([
      200,
      {
        items: [
          { id: id(1), title: 'Mine one' },
          { id: id(2), title: 'Mine two' },
        ],
        limit: 25,
        next_cursor: null,
        pagination: 'LIVE_KEYSET',
      },
    ]);
  });

  it('pages by id keyset', async () => {
    const res = await read(arrange(), `?limit=1&cursor=${id(1)}`);
    expect(res.body).toEqual({
      items: [{ id: id(2), title: 'Mine two' }],
      limit: 1,
      next_cursor: null,
      pagination: 'LIVE_KEYSET',
    });
  });

  it('hands out a cursor when more remain', async () => {
    const res = await read(arrange(), '?limit=1');
    expect(res.body).toMatchObject({ next_cursor: id(1) });
  });

  it('gives a caller with no student record an empty page', async () => {
    const res = await read(arrange(false));
    expect([res.status, res.body]).toEqual([
      200,
      { items: [], limit: 25, next_cursor: null, pagination: 'LIVE_KEYSET' },
    ]);
  });

  it('refuses a page larger than 100', async () => {
    expect((await read(arrange(), '?limit=101')).status).toBe(400);
  });
});
