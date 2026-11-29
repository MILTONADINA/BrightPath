import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { tertiaryClock } from './tertiary-db.helper';
import { TertiaryDeferralController } from './tertiary-deferral.controller';
import { TertiaryDeferralReadService } from './tertiary-deferral-read.service';
import { TertiaryDeferralService } from './tertiary-deferral.service';
import { TertiaryReinstatementService } from './tertiary-reinstatement.service';
import { shapeWorld } from './tertiary-shape.spec-helper';
import { SCHOOL } from './tertiary.spec-helper';

/** INV-CONTRACT-023: deferral, reinstatement and the two deferral reads publish what their services return. */
const NOW = new Date('2026-06-15T10:00:00Z');

describe('INV-CONTRACT-023 tertiary deferral responses match their published DTOs', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('defer, status, reason and reinstate across the deferral lifecycle', async () => {
    const w = shapeWorld();
    w.seedPolicies(['programme', 'deferral']);
    const offering = w.seedOffering();
    const policy = w.db
      .rows('tertiary_policy_versions')
      .find((p) => p.policy_kind === 'deferral');
    const args = [w.prisma, w.audit as never] as const;
    const deferrals = new TertiaryDeferralService(...args);
    const reads = new TertiaryDeferralReadService(...args);
    const status = () =>
      reads.status(w.actor, 'learner-1', { organization_id: SCHOOL });
    const active = await status();
    expect(active.state).toBe('ACTIVE');
    const deferral = await deferrals.decide(w.actor, {
      organization_id: SCHOOL,
      learner_ref: 'learner-1',
      offering_id: offering.id,
      policy_version_id: policy?.id as string,
      outcome: 'APPROVED',
      effective_from: '2026-07-01',
      effective_to: '2026-12-01',
      requested_at: new Date('2026-06-10T08:00:00Z'),
      reason_text: 'Serious family illness (protected)',
      intent_id: 'intent-defer-1',
    });
    const deferred = await status();
    expect(deferred.state).toBe('DEFERRED');
    const reason = await reads.reason(w.actor, deferral.id, {
      organization_id: SCHOOL,
    });
    expect(reason.evidence_ref).toBeNull();
    const reinstated = await new TertiaryReinstatementService(
      ...args,
    ).reinstate(w.actor, deferral.id, {
      organization_id: SCHOOL,
      effective_from: '2027-01-10',
      satisfied_prerequisites: ['PRE-ONE'],
      intent_id: 'intent-reinstate-1',
    });
    expect(reinstated.effective_to).toBeNull();
    expect(
      routeResponseMismatches(TertiaryDeferralController, 'defer', deferral),
    ).toEqual([]);
    expect(
      routeResponseMismatches(
        TertiaryDeferralController,
        'reinstate',
        reinstated,
      ),
    ).toEqual([]);
    for (const body of [active, deferred]) {
      expect(
        routeResponseMismatches(TertiaryDeferralController, 'status', body),
      ).toEqual([]);
    }
    expect(
      routeResponseMismatches(TertiaryDeferralController, 'reason', reason),
    ).toEqual([]);
  });
});
