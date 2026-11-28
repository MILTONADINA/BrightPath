import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TvetCompetencyAccommodationsService } from './competency/tvet-competency-accommodations.service';
import { TvetCompetencyAttemptsService } from './competency/tvet-competency-attempts.service';
import { TvetCompetencyOutcomesService } from './competency/tvet-competency-outcomes.service';
import {
  ORG,
  RULE,
  STUDENT,
  TENANT,
  UNIT_VERSION,
  shapeActor,
  tvetShapeWorld,
} from './competency/tvet-competency-shape.spec-helper';
import { TvetCompetencyAttemptsController } from './tvet-competency-attempts.controller';

const caps = jest.requireActual(
  '../common/capabilities/tvet-competency.capabilities',
);

function world() {
  const w = tvetShapeWorld();
  w.store('competency_attempts');
  w.store('competency_component_outcomes');
  w.store('competency_accommodations');
  w.prisma.competency_unit_versions.findFirst.mockResolvedValue({
    id: UNIT_VERSION,
    unit_key: 'unit-a',
    rule_version_id: RULE,
  });
  return w;
}

const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(TvetCompetencyAttemptsController, handler, body);

/** INV-CONTRACT-023: attempt, outcome and accommodation routes publish their `select` views. */
describe('INV-CONTRACT-023 TVET attempt responses match their published DTOs', () => {
  let spy: jest.SpyInstance;
  beforeEach(() => {
    spy = jest
      .spyOn(caps, 'assertTvetCompetencyCapability')
      .mockImplementation(() => undefined);
  });
  afterEach(() => spy.mockRestore());

  it('openAttempt and recordOutcome: first writes and replays (with an outcome)', async () => {
    const w = world();
    const attempts = new TvetCompetencyAttemptsService(w.shaped);
    const outcomes = new TvetCompetencyOutcomesService(w.shaped);
    const open = () =>
      attempts.openAttempt(
        TENANT,
        STUDENT,
        'unit-a',
        {
          organization_id: ORG,
          intent_id: 'd0000000-0000-4000-8000-000000000001',
          unit_version_id: UNIT_VERSION,
          safety_confirmations: [],
        },
        shapeActor,
      );
    const opened = await open();
    expect(opened.outcomes).toEqual([]);
    const record = () =>
      outcomes.recordOutcome(
        TENANT,
        opened.id,
        {
          organization_id: ORG,
          intent_id: 'd0000000-0000-4000-8000-000000000002',
          component_key: 'theory',
          value: 'C',
          evidence_form: 'written',
          evidence_refs: ['d0000000-0000-4000-8000-0000000000e1'],
        },
        shapeActor,
      );
    const recorded = await record();
    const recordReplay = await record();
    const openReplay = await open();
    expect(openReplay.outcomes).toHaveLength(1);
    for (const body of [opened, openReplay]) {
      expect(shape('openAttempt', body)).toEqual([]);
    }
    for (const body of [recorded, recordReplay]) {
      expect(shape('recordOutcome', body)).toEqual([]);
    }
  });

  it('approveAccommodation: a first record, its replay and a superseding record', async () => {
    const w = world();
    const service = new TvetCompetencyAccommodationsService(w.shaped);
    const approve = (intent: string, supersedes?: string) =>
      service.approveAccommodation(
        TENANT,
        {
          organization_id: ORG,
          intent_id: intent,
          student_id: STUDENT,
          unit_version_id: UNIT_VERSION,
          rule_version_id: RULE,
          accommodation_key: 'oral-alt',
          approval_reference: 'ref-1',
          withdrawn: false,
          ...(supersedes ? { supersedes } : {}),
        },
        shapeActor,
      );
    const first = await approve('d0000000-0000-4000-8000-000000000003');
    const replay = await approve('d0000000-0000-4000-8000-000000000003');
    const next = await approve(
      'd0000000-0000-4000-8000-000000000004',
      first.id,
    );
    expect(next.supersedes).toBe(first.id);
    for (const body of [first, replay, next]) {
      expect(shape('approveAccommodation', body)).toEqual([]);
    }
  });
});
