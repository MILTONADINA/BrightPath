/**
 * Feature 30 FR-070 / AS-R5: the school nomination binding, on the ethics
 * service of the university module as the module builds it, with a nomination
 * stored by its real writer.
 */
import { Logger, type INestApplication } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
  ADMIN,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../approver-grants/approver-grants.spec-helper';
import { asTx } from '../../common/testing/prisma-double.spec-helper';
import { universityTestContext } from '../../university/university-test-context.spec-helper';
import { UniversityResearchCapabilityService } from '../../university/university-research-capability.service';
import { UniversityResearchEthicsService } from '../../university/university-research-ethics.service';
import { SCHOOL_NOMINATION_SOURCE } from './authority-source.ports';
import { SchoolApproverNominationSource } from './school-approver-nomination.source';
import {
  APPROVAL,
  PROJECT,
  RESEARCHER,
  WITHOUT_IT,
  alsoInSibling,
  approvalBody,
  campus,
  name,
  universityOver,
  type Campus,
} from './testing/authority-source.school-nomination.spec-helper';

jest.setTimeout(300_000);

const CAPABILITY = 'research.ethics.approve';
/** Capability, its holder family, and a publisher or appointer family. */
const HOLDER_FAMILIES = [
  [
    CAPABILITY,
    'university.research_ethics_approval',
    'university.research_ethics',
  ],
  [
    'research.supervisor.assign',
    'university.research_supervisor_assignment',
    'university.research_panels',
  ],
  [
    'research.examiner.appoint',
    'university.research_examiner_appointment',
    'university.research_examination',
  ],
  [
    'research.result.issue',
    'university.research_result_issue',
    'university.research_awards',
  ],
  [
    'research.grant.issue',
    'university.research_data_grant_issue',
    'university.research_capabilities',
  ],
] as const;
const REFUSED = { code: 'RESEARCH.AUTHORITY.MISSING' };
const context = () =>
  universityTestContext(TENANT, PERSON, 'teacher', SCHOOL);

describe('AS-R5 school nomination (FR-070)', () => {
  let app: INestApplication;
  let at: Campus;

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  beforeEach(async () => {
    at = campus();
    app = await universityOver(at, PERSON);
  });
  afterEach(() => app.close());
  afterAll(() => jest.restoreAllMocks());

  const ethics = () =>
    app.get(UniversityResearchEthicsService, { strict: false });
  const record = () =>
    ethics().recordApproval(context(), PROJECT, approvalBody());
  const revoke = () =>
    ethics().revokeApproval(context(), PROJECT, APPROVAL, {
      intent_id: randomUUID(),
    });

  it('AS-R5-AC1 the module binds the stored nominations', () => {
    expect(app.get(SCHOOL_NOMINATION_SOURCE, { strict: false })).toBeInstanceOf(
      SchoolApproverNominationSource,
    );
  });

  it('AS-R5-AC1 a named member records an ethics approval', async () => {
    await name(at, PERSON);
    await expect(record()).resolves.toMatchObject({
      project_id: PROJECT,
      state: 'active',
    });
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
    await expect(revoke()).resolves.toMatchObject({
      id: APPROVAL,
      state: 'revoked',
    });
  });

  describe.each(WITHOUT_IT)('AS-R5-AC2 %s', (_case, arrange) => {
    it('records nothing', async () => {
      await arrange(at);
      await expect(record()).rejects.toMatchObject(REFUSED);
      expect(at.approvals).toEqual([]);
    });

    it('revokes nothing', async () => {
      at.open();
      await arrange(at);
      await expect(revoke()).rejects.toMatchObject(REFUSED);
      expect(at.approvals).toEqual([
        expect.objectContaining({ state: 'active' }),
      ]);
    });
  });

  describe.each(HOLDER_FAMILIES)('%s', (capability, holder, publisher) => {
    const holds = (school = SCHOOL, tenantId = TENANT) =>
      app
        .get(UniversityResearchCapabilityService, { strict: false })
        .holdsCapability({ ...context(), tenantId }, capability, school, {
          drafterId: RESEARCHER,
        });

    it('AS-R5-AC1 is held in the school that named the person', async () => {
      alsoInSibling(at, PERSON);
      await name(at, PERSON, holder);
      await expect(holds()).resolves.toBe(true);
      await expect(holds(SIBLING)).resolves.toBe(false);
      await expect(holds(SCHOOL, FOREIGN)).resolves.toBe(false);
    });

    const others = HOLDER_FAMILIES.map(([, family]) => family).filter(
      (family) => family !== holder,
    );
    it.each([publisher, ...others])(
      'AS-R5-AC2 is not held through a nomination for %s',
      async (family) => {
        await name(at, PERSON, family);
        await expect(holds()).resolves.toBe(false);
      },
    );
  });

  it('AS-R5-AC2 a capability with no family reads no nomination', async () => {
    await name(at, PERSON);
    at.db.access_grants.findMany.mockClear();
    await expect(asked(TENANT, SCHOOL, 'school.create')).resolves.toEqual([]);
    expect(at.db.access_grants.findMany).not.toHaveBeenCalled();
  });

  const asked = (
    tenantId = TENANT,
    schoolId = SCHOOL,
    capability = CAPABILITY,
    personId = PERSON,
    tx: Prisma.TransactionClient = at.tx,
  ) =>
    app
      .get<SchoolApproverNominationSource>(SCHOOL_NOMINATION_SOURCE, {
        strict: false,
      })
      .nominationsFor(tenantId, schoolId, capability, personId, tx);

  /** Each argument of the port narrows the answer on its own. */
  describe('AS-R5-AC3 the five arguments of the port', () => {
    beforeEach(async () => {
      // The person is complete in both schools and in a second tenant, so
      // only the nomination itself separates the answers.
      alsoInSibling(at, PERSON);
      at.db.organizations.rows.push({
        id: SCHOOL,
        tenant_id: FOREIGN,
        type: 'school',
        is_active: true,
      });
      at.db.profiles.rows.push({
        id: PERSON,
        tenant_id: FOREIGN,
        status: 'active',
      });
      at.db.user_roles.rows.push({
        id: randomUUID(),
        user_id: PERSON,
        tenant_id: FOREIGN,
        organization_id: SCHOOL,
      });
      await name(at, PERSON);
    });

    it('answers the stored nomination of exactly that question', async () => {
      await expect(asked()).resolves.toEqual([
        expect.objectContaining({
          tenantId: TENANT,
          schoolId: SCHOOL,
          family: CAPABILITY,
          personId: PERSON,
          namedBy: ADMIN,
          namerSchoolId: SCHOOL,
          revokedAt: null,
        }),
      ]);
    });

    it.each([
      ['another tenant', () => asked(FOREIGN)],
      ['another school', () => asked(TENANT, SIBLING)],
      [
        'another capability',
        () => asked(TENANT, SCHOOL, 'research.grant.issue'),
      ],
      ['another person', () => asked(TENANT, SCHOOL, CAPABILITY, OTHER)],
    ])('answers nothing for %s', async (_case, question) => {
      await expect(question()).resolves.toEqual([]);
    });

    it("locks the school and person inside a caller's transaction", async () => {
      // A transaction has every delegate of the service and no $connect.
      const transaction: Record<string, unknown> = { ...at.db };
      delete transaction.$connect;
      at.db.$executeRaw.mockClear();
      await expect(
        asked(TENANT, SCHOOL, CAPABILITY, PERSON, asTx(transaction)),
      ).resolves.toHaveLength(1);
      expect(at.db.$executeRaw).toHaveBeenCalled();
    });
  });
});
