import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SCOPE } from './employment-case-shape.spec-helper';
import { EmploymentPolicyService } from './employment-policy.service';
import { EmploymentTransitionController } from './employment-transition.controller';
import { EmploymentTransitionService } from './employment-transition.service';
import {
  ACTOR,
  ORG,
  StaffMemoryDb,
  TENANT,
  rowId,
  seedStaff,
} from './staff-memory-prisma.spec-helper';

const VERIFIER = '88888888-8888-4888-8888-888888888888';

/** INV-CONTRACT-023: policy publish and transitions return the stored rows. */
describe('INV-CONTRACT-023 employment transition responses match their published DTOs', () => {
  function world() {
    const db = new StaffMemoryDb();
    db.seed('organizations', { id: ORG, tenant_id: TENANT });
    // No login account: the FR-008 fence preflight has nothing to check, and
    // this row is about response shapes (the fence is proven in feature-16-*).
    const staff = seedStaff(db, { user_id: null });
    const policies = new EmploymentPolicyService(db.client());
    const publish = (policy_kind: 'resignation' | 'death_closure') =>
      policies.publish(
        TENANT,
        SCOPE,
        {
          organization_id: ORG,
          jurisdiction: 'KE',
          policy_kind,
          effective_from: '2026-01-01',
          rules: { notice_days: 30 },
        },
        ACTOR,
      );
    const transitions = new EmploymentTransitionService(db.client(), {
      fromTransition: jest.fn().mockResolvedValue(null),
    });
    return { staff, publish, transitions };
  }

  it('publishPolicy: version 1 and version 2', async () => {
    const { publish } = world();
    const first = await publish('resignation');
    const second = await publish('resignation');
    expect(second.version_no).toBe(2);
    for (const body of [first, second]) {
      expect(
        routeResponseMismatches(
          EmploymentTransitionController,
          'publishPolicy',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('recordTransition: unverified-by and verified-by writes, and a replay', async () => {
    const { staff, publish, transitions } = world();
    await publish('resignation');
    await publish('death_closure');
    const record = (dto: Record<string, unknown>) =>
      transitions.record(
        staff.id as string,
        TENANT,
        SCOPE,
        {
          jurisdiction: 'KE',
          effective_date: '2026-06-30',
          evidence_ref: 'evidence-1',
          ...dto,
        } as never,
        ACTOR,
      );
    const resignation = {
      transition_type: 'resignation',
      intent_id: rowId(),
      verified_intent: true,
    };
    const first = await record(resignation);
    const replay = await record(resignation);
    const verified = await record({
      transition_type: 'death_closure',
      intent_id: rowId(),
      verified_by: VERIFIER,
    });
    expect(first).toMatchObject({ verified_by: null });
    expect(verified).toMatchObject({ verified_by: VERIFIER });
    for (const body of [first, replay, verified]) {
      expect(
        routeResponseMismatches(
          EmploymentTransitionController,
          'recordTransition',
          body,
        ),
      ).toEqual([]);
    }
  });
});
