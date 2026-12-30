jest.mock('./assessment-policy-read.helper', () => ({
  listPolicyVersions: jest.fn().mockResolvedValue({ items: [] }),
  findPolicyVersion: jest.fn().mockResolvedValue({ id: 'pol' }),
}));
import {
  findPolicyVersion,
  listPolicyVersions,
} from './assessment-policy-read.helper';
import { AssessmentPolicyVersionsService } from './assessment-policy-versions.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const SCHOOL = '33333333-3333-4333-8333-333333333333';

describe('assessment policy version service edges', () => {
  it('refuses to supersede a version that belongs to another school', async () => {
    const tx = {
      assessment_policy_versions: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: OTHER }),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ id: OTHER }]),
    };
    const prisma = {
      $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };
    const svc = new AssessmentPolicyVersionsService(prisma as never);
    await expect(
      svc.supersede(
        'actor',
        'pol',
        { organization_id: SCHOOL } as never,
        { tenantWide: true, organizationIds: [] },
        TENANT,
        'idem-test-1',
      ),
    ).rejects.toBeDefined();
    expect(tx.assessment_policy_versions.findFirst).toHaveBeenCalledWith({
      where: { id: 'pol', tenant_id: TENANT },
      select: { organization_id: true },
    });
  });

  it('delegates list and findOne', async () => {
    const prisma = { tag: 'db' };
    const svc = new AssessmentPolicyVersionsService(prisma as never);
    const scope = { tenantWide: true, organizationIds: [] };
    await expect(svc.list({} as never, scope, TENANT)).resolves.toEqual({
      items: [],
    });
    await expect(svc.findOne('pol', scope, TENANT)).resolves.toEqual({
      id: 'pol',
    });
    expect(listPolicyVersions).toHaveBeenCalledWith(prisma, {}, scope, TENANT);
    expect(findPolicyVersion).toHaveBeenCalledWith(
      prisma,
      'pol',
      scope,
      TENANT,
    );
  });
});
