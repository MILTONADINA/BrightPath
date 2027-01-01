/**
 * Feature 77 FR-037, FR-038 over HTTP through the university module's own
 * guards and services: the named grant issuer, a person with only the grant.
 * Only the database and authentication are replaced.
 */
import { randomUUID } from 'node:crypto';
import {
  PROJECT,
  SIBLING_PROJECT,
  alsoInSibling,
  campus,
  name,
  type Campus,
} from '../auth/role-grants/testing/authority-source.school-nomination.spec-helper';
import { ApproverGrantsService } from '../approver-grants/approver-grants.service';
import {
  ADMIN,
  END,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  actor,
} from '../approver-grants/approver-grants.spec-helper';
import { GRANT_FAMILY } from './research-capability-acts.spec-helper';
import { asRunningTests, callOver } from './research-screen-http.spec-helper';

const ROOT = '/university/research';
const projects = `${ROOT}/grants/projects?organization_id=${SCHOOL}`;
const grants = `${ROOT}/${PROJECT}/grants`;
const recipients = `${ROOT}/${PROJECT}/grant-recipients?organization_id=${SCHOOL}`;
const body = (holder: string = OTHER) => ({
  intent_id: randomUUID(),
  holder_user_id: holder,
  purpose: 'participant_data',
  valid_to: END.toISOString(),
});

/** A person named to issue data grants, and nothing else. */
async function issuer(at: Campus = campus()) {
  await name(at, PERSON, GRANT_FAMILY);
  return at;
}
const stored = (at: Campus) => at.research.research_data_grants.rows;

interface Refusal {
  arrange: (at: Campus) => Promise<unknown>;
  tenant?: string;
  session?: { actorSub: string };
}
const adminLabel = (at: Campus) => {
  at.db.user_roles.rows.forEach((row) => (row.role = 'admin'));
  return Promise.resolve();
};

describe('research data grant screens (feature 77 FR-037)', () => {
  asRunningTests();

  it('lists approved projects to the named issuer', async () => {
    const at = await issuer();
    await callOver(at, PERSON, async (call) => {
      const page = await call.get(projects);
      expect(page.status).toBe(200);
      expect(page.body).toMatchObject({
        next_cursor: null,
        pagination: 'LIVE_KEYSET',
        items: [{ id: PROJECT, title: 'Soil study' }],
      });
    });
  });

  it('offers recipients by name and never the issuer', async () => {
    const at = await issuer();
    await callOver(at, PERSON, async (call) => {
      const page = await call.get(recipients);
      expect(page.status).toBe(200);
      const ids = (page.body as { items: { user_id: string }[] }).items.map(
        (row) => row.user_id,
      );
      expect(ids).toContain(OTHER);
      expect(ids).not.toContain(PERSON);
    });
  });

  it('issues to another person and lists the grant without any amount', async () => {
    const at = await issuer();
    await callOver(at, PERSON, async (call) => {
      expect((await call.post(grants, body())).status).toBe(201);
      const page = await call.get(`${grants}?organization_id=${SCHOOL}`);
      expect(page.body).toMatchObject({
        items: [
          { holder_user_id: OTHER, purpose: 'participant_data', active: true },
        ],
      });
      expect(JSON.stringify(page.body)).not.toMatch(/amount|currency/);
    });
  });

  it('refuses an issuer who is also the holder', async () => {
    const at = await issuer();
    await callOver(at, PERSON, async (call) => {
      expect((await call.post(grants, body(PERSON))).status).toBe(409);
    });
    expect(stored(at)).toHaveLength(0);
  });

  it('refuses the researcher as issuer of their own project', async () => {
    const at = await issuer();
    at.research.students.rows.splice(0, 1, {
      id: 'student-row',
      tenant_id: TENANT,
      profile_id: PERSON,
    });
    await callOver(at, PERSON, async (call) => {
      expect((await call.get(projects)).body).toMatchObject({ items: [] });
      expect((await call.post(grants, body())).status).toBe(409);
    });
    expect(stored(at)).toHaveLength(0);
  });

  it('answers not found for a project of another school', async () => {
    const at = await issuer();
    alsoInSibling(at, PERSON);
    await name(at, PERSON, GRANT_FAMILY, SIBLING);
    await callOver(at, PERSON, async (call) => {
      const other = `${ROOT}/${SIBLING_PROJECT}`;
      expect(
        (await call.get(`${other}/grants?organization_id=${SCHOOL}`)).status,
      ).toBe(404);
      expect(
        (await call.get(`${other}/grant-recipients?organization_id=${SCHOOL}`))
          .status,
      ).toBe(404);
    });
  });

  const named = (at: Campus) => name(at, PERSON, GRANT_FAMILY);
  it.each<[string, Refusal]>([
    ['no grant', { arrange: () => Promise.resolve() }],
    ['a role label only', { arrange: adminLabel }],
    ['another family', { arrange: (at) => name(at, PERSON) }],
    [
      'another school',
      {
        arrange: (at) => {
          alsoInSibling(at, PERSON);
          return name(at, PERSON, GRANT_FAMILY, SIBLING);
        },
      },
    ],
    ['another tenant', { arrange: named, tenant: FOREIGN }],
    ['a support session', { arrange: named, session: { actorSub: ADMIN } }],
  ])(
    'refuses %s on the reads and the issue',
    async (_label, { arrange, tenant, session }) => {
      const at = campus();
      await arrange(at);
      await callOver(
        at,
        PERSON,
        async (call) => {
          expect((await call.get(projects)).status).toBe(403);
          expect((await call.get(recipients)).status).toBe(403);
          expect(
            (await call.get(`${grants}?organization_id=${SCHOOL}`)).status,
          ).toBe(403);
          expect((await call.post(grants, body())).status).toBe(403);
        },
        { tenant, ...session },
      );
      expect(stored(at)).toHaveLength(0);
    },
  );

  it('refuses an issue without a live second factor', async () => {
    const at = await issuer();
    at.factor.live = false;
    const sent = body();
    await callOver(at, PERSON, async (call) => {
      const refused = await call.post(grants, sent);
      expect(refused.status).toBe(403);
      expect(refused.body).toMatchObject({ code: 'SECURITY.STEP_UP.REQUIRED' });
      expect(stored(at)).toHaveLength(0);
      // The same intent runs once the factor is verified: nothing was kept.
      at.factor.live = true;
      expect((await call.post(grants, sent)).status).toBe(201);
    });
    expect(stored(at)).toHaveLength(1);
  });

  it('refuses a factor that runs out while the write waits for the lock', async () => {
    const at = await issuer();
    at.db.$executeRaw.mockImplementation(() => {
      at.factor.live = false;
      return Promise.resolve(1);
    });
    await callOver(at, PERSON, async (call) => {
      const refused = await call.post(grants, body());
      expect(refused.status).toBe(403);
      expect(refused.body).toMatchObject({
        code: 'SECURITY.STEP_UP.REQUIRED',
      });
    });
    expect(stored(at)).toHaveLength(0);
  });

  it('reads the nomination again after the school lock', async () => {
    const at = campus();
    await name(at, PERSON, GRANT_FAMILY);
    // The nomination is gone by the time the write holds the school lock.
    let waited = false;
    at.db.$executeRaw.mockImplementation(() => {
      waited = true;
      at.db.access_grants.rows.splice(0);
      return Promise.resolve(1);
    });
    await callOver(at, PERSON, async (call) => {
      expect((await call.post(grants, body())).status).toBe(403);
    });
    expect(waited).toBe(true);
    expect(stored(at)).toHaveLength(0);
  });

  it('keeps one intent to its content, and answers it only while they hold', async () => {
    const at = campus();
    const grant = await name(at, PERSON, GRANT_FAMILY);
    const sent = body();
    await callOver(at, PERSON, async (call) => {
      expect((await call.post(grants, sent)).status).toBe(201);
      expect((await call.post(grants, sent)).status).toBe(201);
      expect(
        (await call.post(grants, { ...sent, purpose: 'draft_access' })).status,
      ).toBe(409);
      await new ApproverGrantsService(at.prisma).revoke(actor(ADMIN), {
        organizationId: SCHOOL,
        family: GRANT_FAMILY,
        grantId: grant.id,
        intentId: grant.id,
        reason: 'Appointment ended',
      });
      expect((await call.post(grants, sent)).status).toBe(403);
    });
    expect(stored(at)).toHaveLength(1);
  });
});
