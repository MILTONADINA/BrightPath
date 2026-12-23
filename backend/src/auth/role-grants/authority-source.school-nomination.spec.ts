/**
 * Feature 30 FR-070 / AS-R5: the school nomination binding, proven on both
 * ethics routes through the university module's own providers, with a
 * nomination stored by its real writer. Replaced: the database,
 * authentication and the tertiary release fence (FR-047: a source admits
 * nothing to a release runtime, which the release spec of this folder holds).
 */
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { ApproverGrantsService } from '../../approver-grants/approver-grants.service';
import {
  ADMIN,
  END,
  NOW,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  actor,
  input,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { auditFactsTableFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { UniversityModule } from '../../university/university.module';
import { SupabaseGuard } from '../supabase.guard';
import { SCHOOL_NOMINATION_SOURCE } from './authority-source.ports';
import { AuthoritySourceResolver } from './authority-source.resolver';
import { SchoolApproverNominationSource } from './school-approver-nomination.source';

jest.mock('../../common/family-route-admission.helper', () => ({
  ...jest.requireActual<object>('../../common/family-route-admission.helper'),
  assertFamilyRouteAdmitted: jest.fn(),
}));
jest.setTimeout(300_000);

const PROJECT = '40000000-0000-4000-8000-000000000001';
const APPROVAL = '50000000-0000-4000-8000-000000000001';
const RESEARCHER = '60000000-0000-4000-8000-000000000001';
const ETHICS = 'university.research_ethics';
const RECORD = `/university/research/${PROJECT}/ethics-approvals`;
const REVOKE = `${RECORD}/${APPROVAL}/revoke`;

type Row = Record<string, unknown>;

/** Equality and `in` only; any other operator of a research read fails. */
const matches = (row: Row, where: Row) =>
  Object.entries(where).every(([key, wanted]) => {
    if (typeof wanted !== 'object' || wanted === null)
      return (row[key] ?? null) === wanted;
    const { in: among, ...rest } = wanted as { in?: unknown[] };
    if (!among || Object.keys(rest).length > 0)
      throw new Error(`unmodelled filter on ${key}`);
    return among.includes(row[key]);
  });

const reads = (rows: Row[]) => ({
  findMany: ({ where }: { where: Row }) =>
    Promise.resolve(rows.filter((row) => matches(row, where))),
  findFirst: ({ where }: { where: Row }) =>
    Promise.resolve(rows.find((row) => matches(row, where)) ?? null),
});

/** The research tables beside the stored grants of the approver double. */
function campus() {
  const stored = world();
  const approvals: Row[] = [];
  const open = () => {
    approvals.push({
      id: APPROVAL,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      project_id: PROJECT,
      scope: ['human_participants'],
      site_ids: [],
      valid_from: new Date('2020-01-01T00:00:00Z'),
      valid_to: null,
      state: 'active',
      state_changed_at: null,
      state_intent_id: null,
      state_intent_digest: null,
    });
  };
  const project = {
    id: PROJECT,
    supervisor_id: null,
    proposal_version: 1,
    student_program_enrollments: {
      student_id: 'student-row',
      program_id: 'programme',
      programs: { organization_id: SCHOOL },
    },
  };
  type ProjectWhere = {
    id: string;
    tenant_id: string;
    student_program_enrollments: {
      is: { programs: { is: { organization_id?: { in: string[] } } } };
    };
  };
  Object.assign(stored.db, {
    $connect: jest.fn(),
    ...auditFactsTableFake(),
    research_projects: {
      findFirst: ({ where }: { where: ProjectWhere }) => {
        const schools =
          where.student_program_enrollments.is.programs.is.organization_id?.in;
        const found =
          where.id === PROJECT &&
          where.tenant_id === TENANT &&
          (!schools || schools.includes(SCHOOL));
        return Promise.resolve(found ? project : null);
      },
    },
    students: reads([
      { id: 'student-row', tenant_id: TENANT, profile_id: RESEARCHER },
    ]),
    staff: reads([]),
    research_proposal_versions: reads([]),
    research_capability_grants: reads([]),
    research_ethics_approvals: {
      ...reads(approvals),
      create: ({ data }: { data: Row }) => {
        const row = {
          id: randomUUID(),
          state: 'active',
          state_changed_at: null,
          state_intent_id: null,
          state_intent_digest: null,
          ...data,
        };
        approvals.push(row);
        return Promise.resolve(row);
      },
      updateMany: ({ where, data }: { where: Row; data: Row }) => {
        const hit = approvals.filter((row) => matches(row, where));
        hit.forEach((row) => Object.assign(row, data));
        return Promise.resolve({ count: hit.length });
      },
      findFirstOrThrow: ({ where }: { where: Row }) =>
        Promise.resolve(approvals.find((row) => matches(row, where))),
    },
  });
  return { ...stored, approvals, open };
}

type Campus = ReturnType<typeof campus>;

/** The administrator of a school names a person through the real writer. */
const name = (
  at: Campus,
  personId: string,
  family = ETHICS,
  organizationId = SCHOOL,
) =>
  new ApproverGrantsService(at.prisma).issue(
    actor(),
    input({ personId, family, organizationId }),
  );

const boot = async (at: Campus, caller: string) => {
  const module = await Test.createTestingModule({ imports: [UniversityModule] })
    .overrideProvider(PrismaService)
    .useValue(at.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: caller,
          tenant_id: TENANT,
        };
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  await app.init();
  return app;
};

const recordBody = () => ({
  intent_id: randomUUID(),
  scope: ['human_participants'],
  valid_from: NOW.toISOString(),
  valid_to: END.toISOString(),
});

describe('AS-R5 school nomination on the ethics routes (FR-070)', () => {
  let app: INestApplication;
  let at: Campus;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => app.close());
  afterAll(() => jest.restoreAllMocks());

  const as = async (caller: string) => {
    app = await boot(at, caller);
    return request(app.getHttpServer() as Parameters<typeof request>[0]);
  };
  const record = async (caller: string) =>
    (await as(caller)).post(RECORD).send(recordBody());
  const revoke = async (caller: string) =>
    (await as(caller)).post(REVOKE).send({ intent_id: randomUUID() });

  beforeEach(() => {
    at = campus();
  });

  it('AS-R5-AC1 the module binds the stored nominations', async () => {
    await as(PERSON);
    expect(app.get(SCHOOL_NOMINATION_SOURCE, { strict: false })).toBeInstanceOf(
      SchoolApproverNominationSource,
    );
  });

  it('AS-R5-AC1 a named member records an ethics approval', async () => {
    await name(at, PERSON);
    const response = await record(PERSON);
    expect([response.status, response.body]).toEqual([
      201,
      expect.objectContaining({ project_id: PROJECT, state: 'active' }),
    ]);
    expect(at.approvals).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        recorded_by: PERSON,
      }),
    ]);
  });

  it('AS-R5-AC1 a named member revokes an ethics approval', async () => {
    at.open();
    await name(at, PERSON);
    const response = await revoke(PERSON);
    expect([response.status, response.body]).toEqual([
      201,
      expect.objectContaining({ id: APPROVAL, state: 'revoked' }),
    ]);
  });

  const withoutIt: [string, (where: Campus) => Promise<unknown>][] = [
    ['nobody named', () => Promise.resolve()],
    ['another member named', (where) => name(where, OTHER)],
    [
      'named for another family',
      (where) => name(where, PERSON, 'university.research_panels'),
    ],
    [
      'named at a sibling school only',
      (where) => {
        where.seed({ organization_id: SIBLING });
        return name(where, PERSON, ETHICS, SIBLING);
      },
    ],
    [
      'a withdrawn nomination',
      async (where) => {
        const grant = await name(where, PERSON);
        await new ApproverGrantsService(where.prisma).revoke(actor(ADMIN), {
          organizationId: SCHOOL,
          family: ETHICS,
          grantId: grant.id,
          intentId: randomUUID(),
          reason: 'Appointment ended',
        });
      },
    ],
    [
      'a nominee who left the school',
      async (where) => {
        await name(where, PERSON);
        const rows = where.db.user_roles.rows;
        rows.splice(
          rows.findIndex((row) => row.user_id === PERSON),
          1,
        );
      },
    ],
  ];

  describe.each(withoutIt)('AS-R5-AC2 %s', (_case, arrange) => {
    it('records nothing', async () => {
      await arrange(at);
      const response = await record(PERSON);
      expect([response.status, response.body]).toEqual([
        403,
        expect.objectContaining({ code: 'RESEARCH.AUTHORITY.MISSING' }),
      ]);
      expect(at.approvals).toEqual([]);
    });

    it('revokes nothing', async () => {
      at.open();
      await arrange(at);
      const response = await revoke(PERSON);
      expect([response.status, response.body]).toEqual([
        403,
        expect.objectContaining({ code: 'RESEARCH.AUTHORITY.MISSING' }),
      ]);
      expect(at.approvals).toEqual([
        expect.objectContaining({ state: 'active' }),
      ]);
    });
  });

  it.each([
    'research.supervisor.assign',
    'research.result.issue',
    'research.examiner.appoint',
    'research.grant.issue',
  ])('AS-R5-AC3 %s has no family and reads no nomination', async (act) => {
    await name(at, PERSON);
    await as(PERSON);
    const reader = app.get(AuthoritySourceResolver, { strict: false });
    at.db.access_grants.findMany.mockClear();
    await expect(
      reader.decide({
        capability: act,
        personId: PERSON,
        tenantId: TENANT,
        schoolId: SCHOOL,
      }),
    ).resolves.toEqual({ granted: false, reason: 'NOT_NAMED' });
    expect(at.db.access_grants.findMany).not.toHaveBeenCalled();
  });
});
