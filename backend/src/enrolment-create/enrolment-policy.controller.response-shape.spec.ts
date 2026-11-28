import { UserRole } from '../auth/roles.decorator';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { EnrolmentPolicyController } from './enrolment-policy.controller';
import { EnrolmentPolicyService } from './enrolment-policy.service';
import { enrolmentShapeTx } from './enrolment-shape.spec-helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '44444444-4444-4444-8444-444444444444';

/**
 * INV-CONTRACT-023: the draft route publishes what `policyView` returns. The
 * publish route is left without a schema: its 201 on a state transition is a
 * status question for the owner (plan, "Not a missing schema").
 */
describe('INV-CONTRACT-023 enrolment policy draft response matches its published DTO', () => {
  it('draft: the first version and its replay (published_at null)', async () => {
    const { tx } = enrolmentShapeTx();
    const prisma = {
      user_roles: {
        findMany: async () => [{ role: UserRole.ADMIN, organization_id: null }],
      },
      $transaction: async (work: (client: typeof tx) => unknown) => work(tx),
    };
    const audit = { logAwait: async () => undefined };
    const service = new EnrolmentPolicyService(prisma as never, audit as never);
    const draft = () =>
      service.draft(TENANT, ACTOR, {
        organization_id: SCHOOL,
        prerequisite_kinds: ['ACCEPTED_OFFER'],
        intent_id: '99999999-9999-4999-8999-999999999999',
      });
    const drafted = await draft();
    const replayed = await draft();
    expect(replayed.id).toBe(drafted.id);
    expect(drafted.published_at).toBeNull();
    for (const body of [drafted, replayed]) {
      expect(
        routeResponseMismatches(EnrolmentPolicyController, 'draft', body),
      ).toEqual([]);
    }
  });
});
