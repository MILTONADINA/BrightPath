import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TvetCompetencyAwardsService } from './competency/tvet-competency-awards.service';
import { tvetRuleDefinition } from './competency/tvet-competency-prisma-mock.spec-helper';
import { TvetCompetencyProgressService } from './competency/tvet-competency-progress.service';
import {
  ORG,
  PROGRAM,
  RULE,
  STUDENT,
  TENANT,
  UNIT_VERSION,
  shapeActor,
  tvetShapeWorld,
} from './competency/tvet-competency-shape.spec-helper';
import { TvetCompetencyAwardsController } from './tvet-competency-awards.controller';

const caps = jest.requireActual(
  '../common/capabilities/tvet-competency.capabilities',
);
const ATTEMPT = 'd0000000-0000-4000-8000-0000000000a1';

/** One referenced unit (u1) with a competent attempt, as in the awards spec. */
function world(options: { referenced?: boolean } = {}) {
  const w = tvetShapeWorld();
  w.store('competency_award_decisions');
  const referenced = options.referenced ?? true;
  w.prisma.programme_unit_references.findMany.mockResolvedValue(
    referenced ? [{ unit_version_id: UNIT_VERSION, unit_key: 'u1' }] : [],
  );
  w.prisma.competency_unit_versions.findMany.mockResolvedValue([
    { id: UNIT_VERSION, rule_version_id: RULE },
  ]);
  w.prisma.competency_attempts.findMany.mockResolvedValue([
    { id: ATTEMPT, unit_version_id: UNIT_VERSION },
  ]);
  const outcome = (id: string, key: string) => ({
    id,
    attempt_id: ATTEMPT,
    component_key: key,
    value: 'C',
    assessor_staff_id: 'd0000000-0000-4000-8000-0000000000f1',
    rule_version_id: RULE,
  });
  w.prisma.competency_component_outcomes.findMany.mockResolvedValue([
    outcome('d0000000-0000-4000-8000-0000000000b1', 'theory'),
    outcome('d0000000-0000-4000-8000-0000000000b2', 'practical'),
  ]);
  return w;
}

const query = { organization_id: ORG, program_id: PROGRAM };
const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(TvetCompetencyAwardsController, handler, body);

/** INV-CONTRACT-023: progress, eligibility and decision routes publish what their services return. */
describe('INV-CONTRACT-023 TVET award responses match their published DTOs', () => {
  let spy: jest.SpyInstance;
  beforeEach(() => {
    spy = jest
      .spyOn(caps, 'assertTvetCompetencyCapability')
      .mockImplementation(() => undefined);
  });
  afterEach(() => spy.mockRestore());

  it('getProgress: a programme with one competent unit and an empty programme', async () => {
    const full = await new TvetCompetencyProgressService(
      world().shaped,
    ).progress(TENANT, STUDENT, query, shapeActor);
    const empty = await new TvetCompetencyProgressService(
      world({ referenced: false }).shaped,
    ).progress(TENANT, STUDENT, query, shapeActor);
    expect(full.units).toHaveLength(1);
    expect(empty.percentage).toBeNull();
    for (const body of [full, empty]) {
      expect(shape('getProgress', body)).toEqual([]);
    }
  });

  it('getEligibility: eligible under the rule, and no_rule', async () => {
    const eligible = await new TvetCompetencyProgressService(
      world().shaped,
    ).eligibility(TENANT, STUDENT, query, shapeActor);
    const ruleless = world();
    ruleless.prisma.competency_rule_versions.findFirst.mockResolvedValue({
      id: RULE,
      version_no: 1,
      definition: tvetRuleDefinition({ awardRule: null }),
    });
    const noRule = await new TvetCompetencyProgressService(
      ruleless.shaped,
    ).eligibility(TENANT, STUDENT, query, shapeActor);
    expect(eligible.result).toBe('eligible');
    expect(noRule).toEqual({ result: 'no_rule' });
    for (const body of [eligible, noRule]) {
      expect(shape('getEligibility', body)).toEqual([]);
    }
  });

  it('decide: an award and its replay', async () => {
    const service = new TvetCompetencyAwardsService(world().shaped);
    const decide = () =>
      service.decide(
        TENANT,
        STUDENT,
        {
          organization_id: ORG,
          intent_id: 'd0000000-0000-4000-8000-000000000011',
          program_id: PROGRAM,
          decision: 'award',
          reason: 'meets rule',
          rule_version_id: RULE,
          base_decision_id: null,
        } as never,
        shapeActor,
      );
    const awarded = await decide();
    const replay = await decide();
    expect(replay.id).toBe(awarded.id);
    for (const body of [awarded, replay]) {
      expect(shape('decide', body)).toEqual([]);
    }
  });
});
