/**
 * Feature 30 FR-100: the two research data grant routes over HTTP through the
 * university module's own providers and guards. Replaced: the database,
 * authentication and the tertiary release fence (FR-047).
 */
import { Logger, type INestApplication } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  RESEARCHER,
  SIBLING_PROJECT,
  alsoInSibling,
  campus,
  leaveSchool,
  name,
  universityOver,
  type Campus,
} from '../auth/role-grants/testing/authority-source.school-nomination.spec-helper';
import {
  ADMIN,
  FOREIGN,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';
import { ACTS, GRANT_FAMILY } from './research-capability-acts.spec-helper';

jest.mock('../common/family-route-admission.helper', () => ({
  ...jest.requireActual<object>('../common/family-route-admission.helper'),
  assertFamilyRouteAdmitted: jest.fn(),
}));
jest.setTimeout(300_000);

const GRANTS = ACTS.filter((row) => row.family === GRANT_FAMILY);
const NOT_HELD = [
  403,
  expect.objectContaining({ code: 'RESEARCH.AUTHORITY.MISSING' }),
];

describe('research data grant routes (feature 30 FR-100)', () => {
  let app: INestApplication | undefined;
  let at: Campus;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  beforeEach(() => {
    at = campus();
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => jest.restoreAllMocks());

  const send = async (
    path: string,
    body: () => object,
    tenant = TENANT,
    session: { actorSub?: string } = {},
  ) => {
    app = await universityOver(at, PERSON, tenant, session);
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const response = await request(server).post(path).send(body());
    return [response.status, response.body as object] as const;
  };
  const rows = () =>
    at.research.research_data_grants.rows.map((row) => ({ ...row }));
  /** The person holds only a stored staff grant: no user_roles row. */
  const grantOnly = (organization_id: string) => {
    leaveSchool(at, PERSON);
    at.seed({
      principal_id: PERSON,
      organization_id,
      role: 'teacher',
      operations: [],
    });
  };
  const label = (role: string) =>
    at.db.user_roles.rows.forEach((row) => {
      if (row.user_id === PERSON) row.role = role;
    });

  describe.each(GRANTS)('$act', ({ path, body, outcome, arrange }) => {
    beforeEach(() => arrange?.(at));
    const post = body as () => object;

    it('AS-R11-AC1 admits a named holder whose label grants nothing', async () => {
      label('lecturer');
      await name(at, PERSON, GRANT_FAMILY);
      await expect(send(path, post)).resolves.toEqual([
        201,
        expect.objectContaining(outcome),
      ]);
    });

    it('AS-R11-AC2 admits a named holder with only a stored grant', async () => {
      grantOnly(SCHOOL);
      await name(at, PERSON, GRANT_FAMILY);
      expect(
        at.db.user_roles.rows.filter((row) => row.user_id === PERSON),
      ).toEqual([]);
      await expect(send(path, post)).resolves.toEqual([
        201,
        expect.objectContaining(outcome),
      ]);
    });

    it('AS-R11-AC3 refuses a registrar who was not named', async () => {
      const before = rows();
      await expect(send(path, post)).resolves.toEqual(NOT_HELD);
      expect(rows()).toEqual(before);
    });

    it('AS-R11-AC3 refuses a grant-only member who was not named', async () => {
      grantOnly(SCHOOL);
      const before = rows();
      await expect(send(path, post)).resolves.toEqual(NOT_HELD);
      expect(rows()).toEqual(before);
    });

    it('AS-R11-AC5 refuses a support session of a grant-only holder', async () => {
      grantOnly(SCHOOL);
      await name(at, PERSON, GRANT_FAMILY);
      const before = rows();
      await expect(
        send(path, post, TENANT, { actorSub: ADMIN }),
      ).resolves.toEqual([
        403,
        expect.objectContaining({ code: 'AUTH.IMPERSONATION.DENIED' }),
      ]);
      expect(rows()).toEqual(before);
    });

    it('AS-R11-AC5 refuses a grant-only person of another school', async () => {
      alsoInSibling(at, PERSON);
      await name(at, PERSON, GRANT_FAMILY, SIBLING);
      leaveSchool(at, PERSON);
      grantOnly(SIBLING);
      const before = rows();
      const [status] = await send(path, post);
      expect(status).toBe(403);
      expect(rows()).toEqual(before);
    });

    it("AS-R11-AC5 refuses another school's project", async () => {
      await name(at, PERSON, GRANT_FAMILY);
      const [status] = await send(
        path.replace(/research\/[^/]+/, `research/${SIBLING_PROJECT}`),
        post,
      );
      expect(status).toBe(404);
    });

    it("AS-R11-AC5 refuses another tenant's caller", async () => {
      grantOnly(SCHOOL);
      await name(at, PERSON, GRANT_FAMILY);
      at.db.profiles.rows.splice(
        at.db.profiles.rows.findIndex((row) => row.id === PERSON),
        1,
        { id: PERSON, tenant_id: FOREIGN, status: 'active' },
      );
      const before = rows();
      const [status] = await send(path, post, FOREIGN);
      expect(status).toBe(403);
      expect(rows()).toEqual(before);
    });
  });

  describe('AS-R11-AC4 the drafter issues nothing', () => {
    const issue = GRANTS[0];
    const refused = async () => {
      await expect(
        send(issue.path, issue.body as () => object),
      ).resolves.toEqual([
        409,
        expect.objectContaining({ code: 'RESEARCH.CONFLICT.OF_INTEREST' }),
      ]);
      expect(rows()).toEqual([]);
    };

    it('refuses the researcher of the project', async () => {
      at.research.students.rows.forEach((row) => {
        row.profile_id = PERSON;
      });
      await name(at, PERSON, GRANT_FAMILY);
      await refused();
    });

    it('refuses a protocol submitter of the project', async () => {
      const staffId = randomUUID();
      at.research.staff.rows.push({
        id: staffId,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        user_id: PERSON,
        deleted_at: null,
      });
      at.research.research_proposal_versions.rows.push({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        project_id: issue.path.split('/')[3],
        version: 1,
        transition: 'submitted',
        actor_id: staffId,
      });
      expect(PERSON).not.toBe(RESEARCHER);
      await name(at, PERSON, GRANT_FAMILY);
      await refused();
    });
  });
});
