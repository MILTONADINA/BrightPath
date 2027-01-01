/**
 * Feature 77 FR-035, FR-036, FR-038 over HTTP through the university module's
 * own guards and services: the named ethics approver, a person with only the
 * grant. Only the database and authentication are replaced.
 */
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  APPROVAL,
  ETHICS,
  PROJECT,
  SIBLING_PROJECT,
  alsoInSibling,
  approvalBody,
  campus,
  name,
  type Campus,
} from '../auth/role-grants/testing/authority-source.school-nomination.spec-helper';
import { ApproverGrantsService } from '../approver-grants/approver-grants.service';
import {
  ADMIN,
  FOREIGN,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  actor,
} from '../approver-grants/approver-grants.spec-helper';
import { asRunningTests, callOver } from './research-screen-http.spec-helper';
import { ResearchEthicsRequestQueryDto } from './dto/university-research-screen-reads.dto';

const ROOT = '/university/research';
const requests = (school = SCHOOL, view = '') =>
  `${ROOT}/ethics/requests?organization_id=${school}${view}`;
const approvals = `${ROOT}/${PROJECT}/ethics-approvals`;

/** The campus with one project referred to ethics and not yet decided. */
function waiting(): Campus {
  const at = campus();
  at.research.research_proposal_versions.rows.push({
    tenant_id: TENANT,
    organization_id: SCHOOL,
    project_id: PROJECT,
    version: 1,
    transition: 'referred_for_ethics',
  });
  return at;
}

interface Refusal {
  arrange: (at: Campus) => Promise<unknown>;
  tenant?: string;
  session?: { actorSub: string };
}
const adminLabel = (at: Campus) => {
  at.db.user_roles.rows.forEach((row) => (row.role = 'admin'));
  return Promise.resolve();
};

describe('ethics approval screens (feature 77 FR-035)', () => {
  asRunningTests();

  it('lists waiting requests to the named holder', async () => {
    const at = waiting();
    await name(at, PERSON);
    await callOver(at, PERSON, async (call) => {
      const page = await call.get(requests());
      expect(page.status).toBe(200);
      expect(page.body).toMatchObject({
        limit: 25,
        next_cursor: null,
        pagination: 'LIVE_KEYSET',
        items: [{ id: PROJECT, title: 'Soil study', stage: 'active' }],
      });
      expect(Object.keys((page.body as { items: object[] }).items[0])).toEqual([
        'id',
        'title',
        'stage',
        'supervisor_name',
      ]);
    });
  });

  it('moves a project from waiting to recorded once it is approved', async () => {
    const at = waiting();
    await name(at, PERSON);
    at.open();
    await callOver(at, PERSON, async (call) => {
      expect((await call.get(requests())).body).toMatchObject({ items: [] });
      expect(
        (await call.get(requests(SCHOOL, '&view=recorded'))).body,
      ).toMatchObject({ items: [{ id: PROJECT }] });
    });
  });

  it('lists the approvals of a project to the named holder', async () => {
    const at = waiting();
    await name(at, PERSON);
    at.open();
    await callOver(at, PERSON, async (call) => {
      const page = await call.get(`${approvals}?organization_id=${SCHOOL}`);
      expect(page.status).toBe(200);
      expect(page.body).toMatchObject({
        items: [{ id: APPROVAL, project_id: PROJECT, state: 'active' }],
      });
    });
  });

  it('never offers a holder their own project', async () => {
    const at = waiting();
    await name(at, PERSON);
    at.research.students.rows.splice(0, 1, {
      id: 'student-row',
      tenant_id: TENANT,
      profile_id: PERSON,
    });
    await callOver(at, PERSON, async (call) => {
      expect((await call.get(requests())).body).toMatchObject({ items: [] });
      expect((await call.post(approvals, approvalBody())).status).toBe(403);
    });
    expect(at.approvals).toHaveLength(0);
  });

  it('refuses a page over 100 rows', async () => {
    const query = plainToInstance(ResearchEthicsRequestQueryDto, {
      organization_id: SCHOOL,
      limit: '101',
    });
    const errors = await validate(query);
    expect(errors.map((error) => error.property)).toEqual(['limit']);
  });

  it('answers not found for a project of another school', async () => {
    const at = waiting();
    alsoInSibling(at, PERSON);
    await name(at, PERSON);
    await name(at, PERSON, ETHICS, SIBLING);
    await callOver(at, PERSON, async (call) => {
      const other = `${ROOT}/${SIBLING_PROJECT}/ethics-approvals`;
      expect(
        (await call.get(`${other}?organization_id=${SCHOOL}`)).status,
      ).toBe(404);
    });
  });

  const named = (at: Campus) => name(at, PERSON);
  it.each<[string, Refusal]>([
    ['no grant', { arrange: () => Promise.resolve() }],
    ['a role label only', { arrange: adminLabel }],
    [
      'another family',
      {
        arrange: (at) =>
          name(at, PERSON, 'university.research_data_grant_issue'),
      },
    ],
    [
      'another school',
      {
        arrange: (at) => {
          alsoInSibling(at, PERSON);
          return name(at, PERSON, ETHICS, SIBLING);
        },
      },
    ],
    ['another tenant', { arrange: named, tenant: FOREIGN }],
    ['a support session', { arrange: named, session: { actorSub: ADMIN } }],
  ])(
    'refuses %s on the reads and the record',
    async (_label, { arrange, tenant, session }) => {
      const at = waiting();
      await arrange(at);
      await callOver(
        at,
        PERSON,
        async (call) => {
          expect((await call.get(requests())).status).toBe(403);
          expect(
            (await call.get(`${approvals}?organization_id=${SCHOOL}`)).status,
          ).toBe(403);
          expect((await call.post(approvals, approvalBody())).status).toBe(403);
        },
        { tenant, ...session },
      );
      expect(at.approvals).toHaveLength(0);
    },
  );

  it('refuses a record without a live second factor', async () => {
    const at = waiting();
    await name(at, PERSON);
    at.factor.live = false;
    const sent = approvalBody();
    await callOver(at, PERSON, async (call) => {
      const refused = await call.post(approvals, sent);
      expect(refused.status).toBe(403);
      expect(refused.body).toMatchObject({ code: 'SECURITY.STEP_UP.REQUIRED' });
      expect(at.approvals).toHaveLength(0);
      // The same intent runs once the factor is verified: nothing was kept.
      at.factor.live = true;
      expect((await call.post(approvals, sent)).status).toBe(201);
    });
    expect(at.approvals).toHaveLength(1);
  });

  it('refuses a factor that runs out while the write waits for the lock', async () => {
    const at = waiting();
    await name(at, PERSON);
    at.db.$executeRaw.mockImplementation(() => {
      at.factor.live = false;
      return Promise.resolve(1);
    });
    await callOver(at, PERSON, async (call) => {
      const refused = await call.post(approvals, approvalBody());
      expect(refused.status).toBe(403);
      expect(refused.body).toMatchObject({
        code: 'SECURITY.STEP_UP.REQUIRED',
      });
    });
    expect(at.approvals).toHaveLength(0);
  });

  it('reads the nomination again after the school lock', async () => {
    const at = waiting();
    await name(at, PERSON);
    // The nomination is gone by the time the write holds the school lock.
    let waited = false;
    at.db.$executeRaw.mockImplementation(() => {
      waited = true;
      at.db.access_grants.rows.splice(0);
      return Promise.resolve(1);
    });
    await callOver(at, PERSON, async (call) => {
      expect((await call.post(approvals, approvalBody())).status).toBe(403);
    });
    expect(waited).toBe(true);
    expect(at.approvals).toHaveLength(0);
  });

  it('keeps one intent to its person, and answers it only while they hold', async () => {
    const at = waiting();
    const grant = await name(at, PERSON);
    const body = approvalBody();
    await callOver(at, PERSON, async (call) => {
      const first = await call.post(approvals, body);
      expect(first.status).toBe(201);
      expect(first.body).toMatchObject({
        organization_id: SCHOOL,
        acted_by: PERSON,
      });
      expect((await call.post(approvals, body)).status).toBe(201);
      expect(
        (await call.post(approvals, { ...body, scope: ['animals'] })).status,
      ).toBe(409);
      await new ApproverGrantsService(at.prisma).revoke(actor(ADMIN), {
        organizationId: SCHOOL,
        family: ETHICS,
        grantId: grant.id,
        intentId: grant.id,
        reason: 'Appointment ended',
      });
      expect((await call.post(approvals, body)).status).toBe(403);
    });
    expect(at.approvals).toHaveLength(1);
  });
});
