/**
 * features/feature-24 LG-1, LG-2 and LG-4 (PROVISIONAL): the acts no role holds
 * are read from a stored named grant by the one school-capability reader. The
 * closed catalogue is stood in for here: its own owner fills the real one.
 */
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';

jest.mock('../auth/role-grants/school-capability.catalogue', () => {
  const listed = { 'academic.level.write': { spec: 'test', mfa: 'NONE' } };
  return {
    SCHOOL_CAPABILITIES: listed,
    isSchoolCapability: (id: string) =>
      Object.prototype.hasOwnProperty.call(listed, id),
  };
});

const TENANT = 'tenant-a';
const SCHOOL = 'school-1';
const PERSON = 'person-1';

type Row = Record<string, unknown>;

/** Rows as the reader's filters would return them: a member with one grant. */
const source = (named: Row) => {
  const member = { id: 'member', organization_id: SCHOOL, role: 'teacher' };
  const rows = [{ id: 'named', organization_id: SCHOOL, ...named }];
  return new LocalePolicyCapabilityService({
    access_grants: {
      findMany: ({ where }: { where: { role?: unknown } }) =>
        Promise.resolve(where.role ? [member] : rows),
    },
    access_grant_revocations: { findMany: () => Promise.resolve([]) },
    organizations: { findFirst: () => Promise.resolve({ id: SCHOOL }) },
    profiles: { findFirst: () => Promise.resolve({ id: PERSON }) },
  } as never);
};

describe('LG-2 and LG-4: what the named source answers', () => {
  it('answers the school of a stored named grant of a listed id', async () => {
    await expect(
      source({ mfa_condition: 'NONE' }).organizationsWith(
        TENANT,
        PERSON,
        'academic.level.write',
      ),
    ).resolves.toEqual([SCHOOL]);
  });

  it('answers no school for locale.policy.read, which is not listed', async () => {
    await expect(
      source({ mfa_condition: 'NONE' }).organizationsWith(
        TENANT,
        PERSON,
        'locale.policy.read',
      ),
    ).resolves.toEqual([]);
  });

  it('admits a second-factor grant only with the factor proven', async () => {
    const holder = source({ mfa_condition: 'REQUIRED' });
    await expect(
      holder.organizationsWith(TENANT, PERSON, 'academic.level.write'),
    ).rejects.toMatchObject({ code: 'SECURITY.STEP_UP.REQUIRED' });
    await expect(
      holder.organizationsWith(TENANT, PERSON, 'academic.level.write', true),
    ).resolves.toEqual([SCHOOL]);
  });
});
