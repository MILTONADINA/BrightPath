import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiaryPolicyController } from './tertiary-policy.controller';
import { TertiaryPolicyService } from './tertiary-policy.service';
import { shapeWorld } from './tertiary-shape.spec-helper';
import { SCHOOL } from './tertiary.spec-helper';

/** INV-CONTRACT-023: the policy-version page publishes what `keysetPage` returns. */
describe('INV-CONTRACT-023 tertiary policy list matches its published DTO', () => {
  it('list: a full page with a cursor, the last page and an empty page', async () => {
    const w = shapeWorld();
    w.seedPolicies(['programme', 'waitlist', 'award']);
    const service = new TertiaryPolicyService(w.prisma, w.audit as never);
    const first = await service.list(w.actor, {
      organization_id: SCHOOL,
      limit: 2,
    });
    expect(first.next_cursor).not.toBeNull();
    const last = await service.list(w.actor, {
      organization_id: SCHOOL,
      limit: 2,
      after: first.next_cursor ?? undefined,
    });
    expect(last.next_cursor).toBeNull();
    const empty = await service.list(w.actor, {
      organization_id: SCHOOL,
      policy_kind: 'fee',
    });
    expect(empty.data).toEqual([]);
    for (const body of [first, last, empty]) {
      expect(
        routeResponseMismatches(TertiaryPolicyController, 'list', body),
      ).toEqual([]);
    }
  });
});
