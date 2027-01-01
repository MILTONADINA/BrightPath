/**
 * Feature 77 FR-039 / FR-040 over HTTP through the university module's own
 * guards and services: supervisor assignment, examiner appointment and result
 * issue by a person who holds only the school's grants. Only the database and
 * authentication are replaced.
 */
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
  EXAMINER,
  PROJECT,
  SUPERVISOR,
  alsoInSibling,
  campus,
  name,
  type Campus,
} from '../auth/role-grants/testing/authority-source.school-nomination.spec-helper';
import {
  ADMIN,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';
import * as factor from '../auth/role-grants/session-second-factor';
import { researchHeldReplayView } from './research-act-replay.helper';
import {
  asRunningTests,
  callOver,
  type Call,
} from './research-screen-http.spec-helper';

const ROOT = '/university/research';
const FAMILIES = [
  'university.research_supervisor_assignment',
  'university.research_examiner_appointment',
  'university.research_result_issue',
] as const;

const assignment = () => ({
  intent_id: randomUUID(),
  supervisor_id: SUPERVISOR,
  role: 'supervisor',
  proposal_version: 1,
  reason: 'Appointed by the school',
});
const appointment = () => ({
  intent_id: randomUUID(),
  examiner_id: EXAMINER,
  external: false,
});
const result = () => ({
  intent_id: randomUUID(),
  outcome_label: 'Pass',
  reasons: [{ text: 'Criteria met', source_ref: 'decision-1' }],
});

interface Write {
  act: string;
  family: (typeof FAMILIES)[number];
  path: string;
  body: () => object;
  rows: (at: Campus) => unknown[];
}
const WRITES: Write[] = [
  {
    act: 'assigns a supervisor',
    family: FAMILIES[0],
    path: `${ROOT}/${PROJECT}/supervisors`,
    body: assignment,
    rows: (at) => at.research.supervisor_assignments.rows,
  },
  {
    act: 'appoints an examiner',
    family: FAMILIES[1],
    path: `${ROOT}/${PROJECT}/examiners`,
    body: appointment,
    rows: (at) => at.research.examiner_appointments.rows,
  },
  {
    act: 'issues a result',
    family: FAMILIES[2],
    path: `${ROOT}/${PROJECT}/results`,
    body: result,
    rows: (at) => at.research.research_results.rows,
  },
];

/** The school before any assignment, appointment or result. */
function empty(): Campus {
  const at = campus();
  at.research.examiner_appointments.rows.splice(0);
  return at;
}
const learnerIs = (at: Campus, profile_id: string) =>
  at.research.students.rows.splice(0, 1, {
    id: 'student-row',
    tenant_id: TENANT,
    profile_id,
  });
/** The store's unique key on tenant and intent, which the double lacks. */
function oneIntent(at: Campus) {
  for (const table of [
    at.research.supervisor_assignments,
    at.research.examiner_appointments,
    at.research.research_results,
  ]) {
    const create = table.create;
    table.create = (input) =>
      table.rows.some((row) => row.intent_id === input.data.intent_id)
        ? Promise.reject(
            new Prisma.PrismaClientKnownRequestError('unique', {
              code: 'P2002',
              clientVersion: 'test',
            }),
          )
        : create(input);
  }
}
const list = (path: string, query = '') =>
  `${ROOT}/acts/${path}?organization_id=${SCHOOL}${query}`;

async function choice(call: Call, path: string) {
  const page = await call.get(path);
  expect(page.status).toBe(200);
  return (page.body as { items: { id: string }[] }).items.map((row) => row.id);
}

describe('supervision, examiner and result acts (feature 77 FR-039)', () => {
  asRunningTests();

  it('goes from an empty school to an issued result by grants alone', async () => {
    const at = empty();
    for (const family of FAMILIES) await name(at, PERSON, family);
    await callOver(at, PERSON, async (call) => {
      expect(await choice(call, list('projects', '&act=supervisor'))).toContain(
        PROJECT,
      );
      expect(
        await choice(call, list(`${PROJECT}/people`, '&act=supervisor')),
      ).toContain(SUPERVISOR);
      const assigned = await call.post(WRITES[0].path, assignment());
      expect(assigned.status).toBe(201);
      expect(assigned.body).toMatchObject({
        supervisor_id: SUPERVISOR,
        organization_id: SCHOOL,
        acted_by: PERSON,
      });
      // FR-039: the supervisor just assigned is not offered as examiner.
      expect(
        await choice(call, list(`${PROJECT}/people`, '&act=examiner')),
      ).toEqual([EXAMINER]);
      const supervising = { ...appointment(), examiner_id: SUPERVISOR };
      expect((await call.post(WRITES[1].path, supervising)).status).toBe(409);
      expect((await call.post(WRITES[1].path, appointment())).status).toBe(201);
      expect((await call.post(WRITES[2].path, result())).status).toBe(201);
    });
    for (const write of WRITES) expect(write.rows(at)).toHaveLength(1);
  });

  describe.each(WRITES)('$act', ({ family, path, body, rows }) => {
    const named = (at: Campus) => name(at, PERSON, family);

    it.each<[string, (at: Campus) => Promise<unknown>, object]>([
      ['no grant', () => Promise.resolve(), {}],
      [
        'a role label only',
        (at) => {
          at.db.user_roles.rows.forEach((row) => (row.role = 'admin'));
          return Promise.resolve();
        },
        {},
      ],
      [
        "another school's grant",
        (at) => {
          alsoInSibling(at, PERSON);
          return name(at, PERSON, family, SIBLING);
        },
        {},
      ],
      ['another tenant', named, { tenant: FOREIGN }],
      ['a support session', named, { actorSub: ADMIN }],
    ])('refuses %s', async (_label, arrange, session) => {
      const at = empty();
      await arrange(at);
      await callOver(
        at,
        PERSON,
        async (call) => {
          expect((await call.post(path, body())).status).toBe(403);
        },
        session,
      );
      expect(rows(at)).toHaveLength(0);
    });

    it('refuses a missing second factor and keeps nothing', async () => {
      const at = empty();
      await named(at);
      at.factor.live = false;
      const sent = body();
      await callOver(at, PERSON, async (call) => {
        const refused = await call.post(path, sent);
        expect(refused.status).toBe(403);
        expect(refused.body).toMatchObject({
          code: 'SECURITY.STEP_UP.REQUIRED',
        });
        at.factor.live = true;
        expect((await call.post(path, sent)).status).toBe(201);
      });
      expect(rows(at)).toHaveLength(1);
    });

    it('refuses a factor that runs out while it waits for the lock', async () => {
      const at = empty();
      await named(at);
      at.db.$executeRaw.mockImplementation(() => {
        at.factor.live = false;
        return Promise.resolve(1);
      });
      await callOver(at, PERSON, async (call) => {
        expect((await call.post(path, body())).status).toBe(403);
      });
      expect(rows(at)).toHaveLength(0);
    });

    it('refuses a grant ended while it waits for the lock', async () => {
      const at = empty();
      await named(at);
      let waited = false;
      at.db.$executeRaw.mockImplementation(() => {
        waited = true;
        at.db.access_grants.rows.splice(0);
        return Promise.resolve(1);
      });
      await callOver(at, PERSON, async (call) => {
        expect((await call.post(path, body())).status).toBe(403);
      });
      expect(waited).toBe(true);
      expect(rows(at)).toHaveLength(0);
    });

    it('refuses the learner of the project', async () => {
      const at = empty();
      await named(at);
      learnerIs(at, PERSON);
      await callOver(at, PERSON, async (call) => {
        expect((await call.post(path, body())).status).toBe(409);
      });
      expect(rows(at)).toHaveLength(0);
    });

    it('repeats for its person only while they hold', async () => {
      const at = empty();
      await named(at);
      const sent = body();
      await callOver(at, PERSON, async (call) => {
        const first = await call.post(path, sent);
        expect(first.status).toBe(201);
        const again = await call.post(path, sent);
        expect(again.status).toBe(201);
        expect(again.body).toMatchObject({
          id: (first.body as { id: string }).id,
        });
        at.db.access_grants.rows.splice(0);
        expect((await call.post(path, sent)).status).toBe(403);
      });
      expect(rows(at)).toHaveLength(1);
    });

    it("refuses another person's intent", async () => {
      const at = empty();
      oneIntent(at);
      await named(at);
      await name(at, OTHER, family);
      const sent = body();
      await callOver(at, PERSON, async (call) => {
        expect((await call.post(path, sent)).status).toBe(201);
      });
      await callOver(at, OTHER, async (call) => {
        const answer = await call.post(path, sent);
        expect(answer.status).toBe(409);
        expect(JSON.stringify(answer.body)).not.toContain(PERSON);
      });
      expect(rows(at)).toHaveLength(1);
    });
  });

  it.each<[string, Write, string]>([
    ['supervisor', WRITES[0], SUPERVISOR],
    ['examiner', WRITES[1], EXAMINER],
  ])(
    'never lets a person make themselves %s',
    async (_role, write, staffId) => {
      const at = empty();
      await name(at, PERSON, write.family);
      for (const row of at.research.staff.rows)
        if (row.id === staffId) row.user_id = PERSON;
      await callOver(at, PERSON, async (call) => {
        expect((await call.post(write.path, write.body())).status).toBe(409);
      });
      expect(write.rows(at)).toHaveLength(0);
    },
  );

  it('never lets a supervisor of the project issue its result', async () => {
    const at = empty();
    await name(at, OTHER, FAMILIES[2]);
    at.research.supervisor_assignments.rows.push({
      id: randomUUID(),
      tenant_id: TENANT,
      project_id: PROJECT,
      supervisor_id: SUPERVISOR,
    });
    await callOver(at, OTHER, async (call) => {
      expect((await call.post(WRITES[2].path, result())).status).toBe(409);
    });
    expect(at.research.research_results.rows).toHaveLength(0);
  });

  it.each(['projects', `${PROJECT}/people`])(
    'shows no %s list without the grant',
    async (path) => {
      const at = empty();
      await callOver(at, PERSON, async (call) => {
        const page = await call.get(list(path, '&act=supervisor'));
        expect(page.status).toBe(403);
      });
    },
  );

  it('releases a stored answer only to a holder with a proven factor', async () => {
    const at = empty();
    const view = researchHeldReplayView('research.result.issue');
    const answer = { organization_id: SCHOOL, acted_by: PERSON };
    const replay = () => view(at.prisma, TENANT, answer);
    const proven = jest
      .spyOn(factor, 'sessionFactorProven')
      .mockReturnValue(true);
    await expect(replay()).rejects.toMatchObject({
      response: { code: 'RESEARCH.AUTHORITY.MISSING' },
    });
    await name(at, PERSON, FAMILIES[2]);
    await expect(replay()).resolves.toEqual(answer);
    proven.mockReturnValue(false);
    await expect(replay()).rejects.toMatchObject({
      code: 'SECURITY.STEP_UP.REQUIRED',
    });
    proven.mockRestore();
  });
});
