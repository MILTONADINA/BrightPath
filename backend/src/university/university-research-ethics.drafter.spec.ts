import { fenceRaw } from './research-fence.spec-helper';
/**
 * Feature 30 FR-064 / AS-R4-AC4: the project's researcher and protocol
 * submitter never approve its ethics scope. Real ethics service, capability
 * service and authority source; the ids of a person, a student row and a staff
 * row are all different, as in the database.
 */
import { Logger } from '@nestjs/common';
import { UniversityResearchEthicsService } from './university-research-ethics.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { universityTestContext } from './university-test-context.spec-helper';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import {
  SCHOOL_NOMINATION_SOURCE,
  type SchoolNominationSource,
} from '../auth/role-grants/authority-source.ports';
import { built } from '../auth/role-grants/authority-source.di.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  NOW,
  nomination,
} from '../auth/role-grants/authority-source.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';

const TENANT = 'tenant-1';
const ORG = 'org-a';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const APPROVAL = '22222222-2222-4222-8222-222222222222';
const INTENT = '44444444-4444-4444-8444-444444444444';
const RESEARCHER = 'user-researcher';
const SUBMITTER = 'user-submitter';
const REVIEWER = 'user-reviewer';
const APPROVER = 'user-approver';

beforeAll(() => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

type Row = Record<string, unknown>;
type Where = { where: Row };

/** A table that answers only rows matching every equality of the predicate. */
const table = (rows: Row[]) => {
  const matching = ({ where }: Where) =>
    rows.filter((row) =>
      Object.entries(where).every(([key, value]) => row[key] === value),
    );
  return {
    findFirst: jest.fn((query: Where) =>
      Promise.resolve(matching(query)[0] ?? null),
    ),
    findMany: jest.fn((query: Where) => Promise.resolve(matching(query))),
  };
};

interface Facts {
  /** How the caller holds the capability. */
  holding: 'grant row' | 'nomination' | 'nothing';
  researcherAccount?: string | null;
  submitted?: boolean;
}

async function world(caller: string, facts: Facts) {
  const staffRow = (id: string, user_id: string) => ({
    id,
    user_id,
    tenant_id: TENANT,
  });
  const version = (actor_id: string, transition: string) => ({
    id: `v-${actor_id}-${transition}`,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    transition,
    actor_id,
  });
  const students = table([
    {
      id: 'student-row-1',
      tenant_id: TENANT,
      profile_id:
        facts.researcherAccount === undefined
          ? RESEARCHER
          : facts.researcherAccount,
    },
  ]);
  const versions = table([
    ...(facts.submitted === false ? [] : [version('staff-row-7', 'submitted')]),
    version('staff-row-9', 'approved'),
  ]);
  const created = jest.fn(({ data }: { data: Row }) =>
    Promise.resolve({
      id: APPROVAL,
      ...data,
      state: 'active',
      state_changed_at: null,
    }),
  );
  const transitioned = jest.fn(() => Promise.resolve({ count: 1 }));
  const approval = {
    id: APPROVAL,
    project_id: PROJECT,
    scope: ['people'],
    site_ids: [],
    valid_from: new Date('2020-01-01T00:00:00Z'),
    valid_to: null,
    state: 'active',
    state_changed_at: null,
    state_intent_id: null,
    state_intent_digest: null,
  };
  const tx = {
    research_ethics_approvals: {
      create: created,
      updateMany: transitioned,
      findFirstOrThrow: () =>
        Promise.resolve({ ...approval, state: 'revoked' }),
    },
    ...auditFactsFake(),
    ...fenceRaw(),
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    ...tx,
    research_projects: {
      findFirst: () =>
        Promise.resolve({
          id: PROJECT,
          supervisor_id: 'staff-row-1',
          proposal_version: 1,
          student_program_enrollments: {
            student_id: 'student-row-1',
            program_id: 'program-1',
            programs: { organization_id: ORG },
          },
        }),
    },
    research_ethics_approvals: {
      findFirst: jest.fn((query: Where) =>
        Promise.resolve('intent_id' in query.where ? null : approval),
      ),
    },
    research_governance_decisions: { findFirst: jest.fn() },
    research_capability_grants: table(
      facts.holding === 'grant row'
        ? [
            {
              tenant_id: TENANT,
              user_id: caller,
              organization_id: ORG,
              capability: 'research.ethics.approve',
              valid_from: new Date('2020-01-01T00:00:00Z'),
              valid_to: null,
              revoked_at: null,
            },
          ]
        : [],
    ),
    students,
    staff: table([
      staffRow('staff-row-7', SUBMITTER),
      staffRow('staff-row-9', REVIEWER),
    ]),
    research_proposal_versions: versions,
    audit_logs: { create: jest.fn() },
    $transaction: (run: (t: unknown) => unknown) => run({ ...prisma, ...tx }),
  };
  const nominations: SchoolNominationSource = {
    nominationsFor: () =>
      Promise.resolve(
        facts.holding === 'nomination'
          ? [
              nomination({
                tenantId: TENANT,
                schoolId: ORG,
                namerSchoolId: ORG,
                personId: caller,
                namedBy: 'user-namer',
              }),
            ]
          : [],
      ),
  };
  // The other ports of the source keep their refusing defaults.
  const service = await built(
    UniversityResearchEthicsService,
    UniversityResearchCapabilityService,
    AuthoritySourceResolver,
    { provide: PrismaService, useValue: prisma },
    { provide: SCHOOL_NOMINATION_SOURCE, useValue: nominations },
  );
  const context = universityTestContext(TENANT, caller, 'registrar', ORG);
  return {
    prisma,
    created,
    transitioned,
    students,
    versions,
    approve: () =>
      service.recordApproval(context, PROJECT, {
        intent_id: INTENT,
        scope: ['people'],
        valid_from: '2026-01-01T00:00:00Z',
      }),
    revoke: () =>
      service.revokeApproval(context, PROJECT, APPROVAL, {
        intent_id: INTENT,
      }),
  };
}

const refused = (reason?: string) => ({
  code: 'RESEARCH.AUTHORITY.MISSING',
  details: {
    missingCapability: 'research.ethics.approve',
    ...(reason ? { reason } : {}),
  },
});

describe.each(['grant row', 'nomination'] as const)(
  'AS-R4-AC4 ethics approval held by %s',
  (holding) => {
    it.each([
      ['the researcher', RESEARCHER],
      ['the protocol submitter', SUBMITTER],
    ])('refuses %s, with no effect and an audit fact', async (_name, who) => {
      const w = await world(who, { holding });
      await expect(w.approve()).rejects.toMatchObject(
        refused('DRAFTER_CANNOT_APPROVE'),
      );
      expect(w.created).not.toHaveBeenCalled();
      expect(w.prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['another holder', APPROVER],
      // Deciding on a version is not submitting the protocol.
      ['a reviewer of an earlier version', REVIEWER],
    ])('admits %s', async (_name, who) => {
      const w = await world(who, { holding });
      await expect(w.approve()).resolves.toMatchObject({ id: APPROVAL });
      expect(w.created).toHaveBeenCalledTimes(1);
    });

    it('refuses a project that stores neither person', async () => {
      const w = await world(APPROVER, {
        holding,
        researcherAccount: null,
        submitted: false,
      });
      await expect(w.approve()).rejects.toMatchObject(
        refused('DRAFTER_UNKNOWN'),
      );
      expect(w.created).not.toHaveBeenCalled();
    });

    it('takes the submitter where the researcher has no account', async () => {
      const w = await world(APPROVER, { holding, researcherAccount: null });
      await expect(w.approve()).resolves.toMatchObject({ id: APPROVAL });
    });
  },
);

describe('AS-R4-AC4 ethics drafter lookup and revocation', () => {
  it('reads each person inside the tenant and the school of the project', async () => {
    const w = await world(SUBMITTER, { holding: 'grant row' });
    await expect(w.approve()).rejects.toMatchObject(
      refused('DRAFTER_CANNOT_APPROVE'),
    );
    expect(w.versions.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: ORG,
        project_id: PROJECT,
        transition: 'submitted',
        actor_id: 'staff-row-7',
      },
      select: { id: true },
    });
    const other = await world(APPROVER, { holding: 'grant row' });
    await other.approve();
    expect(other.students.findFirst).toHaveBeenCalledWith({
      where: { id: 'student-row-1', tenant_id: TENANT },
      select: { profile_id: true },
    });
  });

  it('refuses a caller who holds nothing with the ordinary answer', async () => {
    const w = await world(APPROVER, { holding: 'nothing' });
    await expect(w.approve()).rejects.toMatchObject(refused());
    expect(w.created).not.toHaveBeenCalled();
  });

  // Revocation is not an approval (FR-059, FR-064): it only narrows.
  it.each([
    ['another person', APPROVER, {}],
    ['the researcher', RESEARCHER, {}],
    [
      'anyone, where no drafter is stored',
      APPROVER,
      { researcherAccount: null, submitted: false },
    ],
  ])(
    'AS-R4-AC7 lets a school-named ethics officer revoke: %s',
    async (_name, who, facts) => {
      const w = await world(who, { holding: 'nomination', ...facts });
      await expect(w.revoke()).resolves.toMatchObject({ state: 'revoked' });
      expect(w.transitioned).toHaveBeenCalledTimes(1);
    },
  );

  it('keeps a recorded grant effective on revocation', async () => {
    const w = await world(RESEARCHER, { holding: 'grant row' });
    await expect(w.revoke()).resolves.toMatchObject({ state: 'revoked' });
  });

  it('refuses a revocation by a caller who holds nothing', async () => {
    const w = await world(APPROVER, { holding: 'nothing' });
    await expect(w.revoke()).rejects.toMatchObject(refused());
    expect(w.transitioned).not.toHaveBeenCalled();
  });
});
