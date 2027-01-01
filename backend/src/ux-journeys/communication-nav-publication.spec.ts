import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import type { SchoolCapabilityClient } from '../auth/role-grants/school-capability-grants.helper';
import {
  StagingUxOperationGrants,
  StagingUxReleaseCatalogue,
} from './staging-release-catalogue.adapter';

const DRAFT = ['BP-COMMS-AUDIENCE-DRAFT-001', 'BP-COMMS-QUIET-HOURS-DRAFT-001'];
const SIGN = ['BP-COMMS-AUDIENCE-PUBLISH-001', 'BP-COMMS-QUIET-HOURS-SIGN-001'];
const projection = new Set<RoleCapability>(['BP-ATTENDANCE-POLICY-001']);

const visible = jest.fn<Promise<string[]>, unknown[]>();
const named = jest.fn<Promise<boolean>, [string, string, string]>();
jest.mock('../auth/role-grants/school-capability-holding.helper', () => ({
  capabilitiesVisibleAt: (...args: unknown[]) => visible(...args),
}));
jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  schoolCapabilityGrants: () => Promise.resolve([]),
}));
jest.mock('../approver-grants/named-approver.service', () => ({
  NamedApproverService: class {
    isNamedApprover(school: string, family: string, person: string) {
      return named(school, family, person);
    }
  },
}));
jest.mock('../auth/role-grants/pending-route-admissions', () => ({
  NAMED_SIGNER_SCREENS: {
    'communication.audience': { id: 'BP-COMMS-AUDIENCE-PUBLISH-001' },
    'communication.quiet_hours': { id: 'BP-COMMS-QUIET-HOURS-SIGN-001' },
  },
  APPROVER_DUTY_FAMILIES: {},
  PENDING_SCHOOL_ADMISSIONS: {},
  holdsSchoolRole: () => Promise.resolve(false),
}));

const prisma = {} as SchoolCapabilityClient;
const ask = (school: string | null = 's1') =>
  new StagingUxOperationGrants(prisma, projection).grantedOperations(
    't1',
    'u1',
    'portal',
    school,
  );
const communication = (ids: ReadonlySet<string>) =>
  [...ids].filter((id) => id.startsWith('BP-COMMS-')).sort();

describe('J010 the audience and quiet-hours menu ids (PROVISIONAL b1229)', () => {
  beforeEach(() => {
    visible.mockReset().mockResolvedValue([]);
    named.mockReset().mockResolvedValue(false);
  });
  const nodeEnv = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = nodeEnv;
  });

  it('answers the two draft ids to a dispatch holder at the acting school', async () => {
    visible.mockResolvedValue(['communication.dispatch']);
    expect(communication(await ask())).toEqual(DRAFT);
  });

  it('answers each publish id to the named approver of its family only', async () => {
    named.mockImplementation((_school, family) =>
      Promise.resolve(family === 'communication.quiet_hours'),
    );
    expect(communication(await ask())).toEqual([SIGN[1]]);
    named.mockImplementation((_school, family) =>
      Promise.resolve(family === 'communication.audience'),
    );
    expect(communication(await ask())).toEqual([SIGN[0]]);
  });

  it('answers none without an acting school, a grant or a nomination', async () => {
    expect(communication(await ask())).toEqual([]);
    visible.mockResolvedValue(['communication.dispatch']);
    named.mockResolvedValue(true);
    expect(communication(await ask(null))).toEqual([]);
  });

  it('publishes the four ids in the staging vocabulary', async () => {
    const catalogue = new StagingUxReleaseCatalogue(projection, {});
    const { published } = await catalogue.current();
    expect(published.map((row) => row.operationId)).toEqual(
      expect.arrayContaining([...DRAFT, ...SIGN]),
    );
  });

  it('publishes none of them in a release-restricted runtime', async () => {
    process.env.NODE_ENV = 'production';
    visible.mockResolvedValue(['communication.dispatch']);
    named.mockResolvedValue(true);
    expect(communication(await ask())).toEqual([]);
  });
});
