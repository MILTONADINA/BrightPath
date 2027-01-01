import { asPrisma, asTx } from '../../common/testing/prisma-double.spec-helper';
import { LmsAccessDecisions } from './access-decisions.service';
import type { AccessActor } from './access-governance';

const actor: AccessActor = {
  tenantId: '10000000-0000-4000-8000-000000000001',
  schoolId: '10000000-0000-4000-8000-000000000002',
  userId: '10000000-0000-4000-8000-000000000003',
  family: 'lms.guardian_access',
};
const draft = {
  id: '10000000-0000-4000-8000-000000000004',
  drafter_id: actor.userId,
  version_no: 1,
  target_kind: 'policy',
  state: 'approved',
  family: 'lms_guardian_material',
};
const publish = { draftId: draft.id, intentId: 'intent-1' };

it.each(['lms.guardian_access', 'lms.accommodations'] as const)(
  'FR-009.b %s refuses own publication and stale review before any insert',
  async (family) => {
    const query = jest.fn().mockResolvedValue([draft]);
    const tx = asTx({
      $executeRaw: jest.fn().mockResolvedValue(1),
      $queryRaw: (sql: { text: string }) =>
        sql.text.includes('has_verified_factor')
          ? Promise.resolve([{ has_verified_factor: false }])
          : query(),
    });
    const prisma = asPrisma({ $transaction: jest.fn((fn) => fn(tx)) });
    const service = new LmsAccessDecisions(prisma, {
      isNamedApprover: jest.fn().mockResolvedValue(true),
    });
    await expect(
      service.publish({ ...actor, family }, publish),
    ).rejects.toMatchObject({
      provenNoEffect: true,
      response: { code: 'LMS.ACCESS.SELF_APPROVAL_DENIED' },
    });
    query.mockResolvedValue([]);
    await expect(
      service.publish({ ...actor, family }, publish),
    ).rejects.toMatchObject({
      provenNoEffect: true,
      response: { code: 'LMS.ACCESS.BASE_VERSION_STALE' },
    });
    expect(query).toHaveBeenCalledTimes(2);
  },
);
