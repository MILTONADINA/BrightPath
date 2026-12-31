import { schoolCapabilityGrants } from '../auth/role-grants/school-capability-grants.helper';
import { assertRecordable } from './fee-replacement-guard.helper';

jest.mock('../auth/role-grants/school-capability-grants.helper', () => ({
  schoolCapabilityGrants: jest.fn(),
  grantSchools: (grants: Array<{ organizationId: string }>) =>
    grants.map((grant) => grant.organizationId),
}));

const grants = schoolCapabilityGrants as jest.Mock;

const fee = (id: string) => ({
  id,
  name: id,
  lineage_id: null,
  category: 'levy',
  grade_level_id: null,
  currency: null,
  billing_frequency: 'annual',
});

/** A tenant-wide fee whose component is published at these schools. */
const record = (published: Array<string | null>) =>
  assertRecordable(
    {
      fee_structures: {
        findMany: jest.fn().mockResolvedValue([fee('new'), fee('old')]),
      },
      finance_fee_items: { findMany: jest.fn().mockResolvedValue([]) },
      fee_policy_versions: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            published.map((organization_id) => ({ organization_id })),
          ),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    } as never,
    { tenantId: 't', actorId: 'u', organizationId: null },
    { key: 'new' },
    'old',
  );

const holds = (...schools: string[]) =>
  grants.mockResolvedValue(
    schools.map((organizationId) => ({ organizationId })),
  );

describe('FR-019.g publishing permission for a tenant-wide fee', () => {
  it('is needed at every school that published a member', async () => {
    holds('a');
    await expect(record(['a', 'b'])).rejects.toMatchObject({ status: 403 });
    holds('a', 'b');
    await expect(record(['a', 'b'])).resolves.toBeUndefined();
  });

  it('cannot be covered for a tenant-wide published version', async () => {
    holds('a', 'b');
    await expect(record([null])).rejects.toThrow('the whole organisation');
  });
});
