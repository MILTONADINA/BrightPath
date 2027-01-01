import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TertiaryClearanceService } from './tertiary-clearance.service';
import { tertiaryClock } from './tertiary-db.helper';
import { TertiaryProgressionController } from './tertiary-progression.controller';
import { TertiaryProgressionService } from './tertiary-progression.service';
import { shapeWorld } from './tertiary-shape.spec-helper';
import { SCHOOL } from './tertiary.spec-helper';
import { seedLearner } from './programme-enrolment.spec-helper';

/** INV-CONTRACT-023: clearance and progression routes publish what their services return. */
const NOW = new Date('2026-06-15T10:00:00Z');

describe('INV-CONTRACT-023 tertiary progression responses match their published DTOs', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('clearance and restrict: an open record (no notice) and a restriction (notice and appeal set)', async () => {
    const w = shapeWorld();
    const policy = w.seedPolicy('clearance');
    const service = new TertiaryClearanceService(w.prisma, w.audit as never);
    const open = await service.record(w.actor, {
      organization_id: SCHOOL,
      learner_ref: 'learner-1',
      kind: 'debt',
      status: 'OPEN',
      intent_id: 'intent-clear-1',
    });
    expect(open.appeal_until).toBeNull();
    const restricted = await service.restrict(w.actor, {
      organization_id: SCHOOL,
      learner_ref: 'learner-1',
      kind: 'debt',
      policy_version_id: policy.id,
      restriction_scope: 'ceremony-only',
      supersedes_id: open.id,
      intent_id: 'intent-restrict-1',
    });
    expect(restricted.appeal_until).not.toBeNull();
    expect(
      routeResponseMismatches(TertiaryProgressionController, 'clearance', open),
    ).toEqual([]);
    expect(
      routeResponseMismatches(
        TertiaryProgressionController,
        'restrict',
        restricted,
      ),
    ).toEqual([]);
  });

  it('decide and discontinue: probation (support interval set) and discontinuation (null)', async () => {
    const w = shapeWorld();
    w.seedPolicies(['grading', 'examination']);
    const rule = w.seedPolicy('standing');
    const learner = seedLearner(w, 1);
    w.db.rows('students')[0].profile_id = 'linked-student';
    const service = new TertiaryProgressionService(w.prisma, w.audit as never);
    const decide = (
      kind: string,
      outcome: string,
      kinds: readonly string[],
      n: number,
    ) =>
      service.decide(
        w.actor,
        {
          organization_id: SCHOOL,
          learner_ref: learner,
          kind,
          outcome_code: outcome,
          rule_version_id: rule.id,
          reason: 'Committee reviewed the calculated evidence',
          evidence: {
            calculation_version: 'calc-v7',
            calculated_value: '1.37',
            source_ref: 'calc-run-1',
          },
          intent_id: `intent-progress-${n}`,
        } as never,
        kinds,
      );
    const probation = await decide(
      'PROBATION',
      'SUPPORT_INTERVAL',
      ['STANDING', 'PROBATION'],
      1,
    );
    expect(probation.support_start).not.toBeNull();
    const replay = await decide(
      'PROBATION',
      'SUPPORT_INTERVAL',
      ['STANDING', 'PROBATION'],
      1,
    );
    expect(replay.replayed).toBe(true);
    const discontinued = await decide(
      'DISCONTINUATION',
      'DISCONTINUED',
      ['DISCONTINUATION'],
      2,
    );
    expect(discontinued.support_start).toBeNull();
    for (const body of [probation, replay]) {
      expect(
        routeResponseMismatches(TertiaryProgressionController, 'decide', body),
      ).toEqual([]);
    }
    expect(
      routeResponseMismatches(
        TertiaryProgressionController,
        'discontinue',
        discontinued,
      ),
    ).toEqual([]);
  });
});
