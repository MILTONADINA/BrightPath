import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TvetCompetencyProgrammeReferencesService } from './competency/tvet-competency-programme-references.service';
import {
  ORG,
  PROGRAM,
  TENANT,
  UNIT_VERSION,
  shapeActor,
  tvetShapeWorld,
} from './competency/tvet-competency-shape.spec-helper';
import { TvetCompetencyProgrammesController } from './tvet-competency-programmes.controller';

const caps = jest.requireActual(
  '../common/capabilities/tvet-competency.capabilities',
);

/**
 * INV-CONTRACT-023: the programme-reference route returns its `select`
 * without `request_digest`, like the other feature-91 writes.
 */
describe('INV-CONTRACT-023 TVET programme-reference response matches its published DTO', () => {
  let spy: jest.SpyInstance;
  beforeEach(() => {
    spy = jest
      .spyOn(caps, 'assertTvetCompetencyCapability')
      .mockImplementation(() => undefined);
  });
  afterEach(() => spy.mockRestore());

  it('createReference: the first reference and its replay', async () => {
    const w = tvetShapeWorld();
    w.store('programme_unit_references');
    w.prisma.competency_unit_versions.findFirst.mockResolvedValue({
      id: UNIT_VERSION,
      unit_key: 'unit-a',
      organization_id: ORG,
    });
    const service = new TvetCompetencyProgrammeReferencesService(w.shaped);
    const create = () =>
      service.createProgrammeReference(
        TENANT,
        PROGRAM,
        {
          organization_id: ORG,
          intent_id: 'd0000000-0000-4000-8000-000000000021',
          unit_version_id: UNIT_VERSION,
        },
        shapeActor,
      );
    const created = await create();
    const replay = await create();
    expect(replay?.id).toBe(created?.id);
    for (const body of [created, replay]) {
      expect(Object.keys(body ?? {}).sort()).toEqual([
        'created_at',
        'id',
        'program_id',
        'unit_key',
        'unit_version_id',
      ]);
      expect(body).not.toHaveProperty('request_digest');
      expect(
        routeResponseMismatches(
          TvetCompetencyProgrammesController,
          'createReference',
          body,
        ),
      ).toEqual([]);
    }
  });
});
