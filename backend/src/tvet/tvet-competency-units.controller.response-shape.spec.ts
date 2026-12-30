import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TvetCompetencyUnitsService } from './competency/tvet-competency-units.service';
import {
  ORG,
  RULE,
  TENANT,
  shapeActor,
  tvetShapeWorld,
} from './competency/tvet-competency-shape.spec-helper';
import { TvetCompetencyUnitsController } from './tvet-competency-units.controller';

const caps = jest.requireActual(
  '../common/capabilities/tvet-competency.capabilities',
);

type Row = Record<string, unknown>;

const versionBody = (intent: string, base: number | null, hours: boolean) => ({
  organization_id: ORG,
  intent_id: intent,
  rule_version_id: RULE,
  learning_outcomes: ['LO1'],
  components: ['theory', 'practical'],
  required_evidence: [
    { component_key: 'theory', evidence_forms: ['written'] },
    { component_key: 'practical', evidence_forms: ['practical'] },
  ],
  ...(hours
    ? {
        hours: [
          {
            component_key: 'practical',
            required: 40,
            unit: 'hours',
            source_rule_version_id: RULE,
          },
        ],
      }
    : {}),
  provenance: { source: 'NQF', reference: 'U-1' },
  base_version: base,
});

const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(TvetCompetencyUnitsController, handler, body);

/** INV-CONTRACT-023: unit-version create and list publish `toTvetUnitVersionView`. */
describe('INV-CONTRACT-023 TVET unit-version responses match their published DTOs', () => {
  let spy: jest.SpyInstance;
  beforeEach(() => {
    spy = jest
      .spyOn(caps, 'assertTvetCompetencyCapability')
      .mockImplementation(() => undefined);
  });
  afterEach(() => spy.mockRestore());

  it('createVersion (v1 without hours, its replay, v2 with hours) and both list routes', async () => {
    const w = tvetShapeWorld();
    const rows = w.store('competency_unit_versions');
    w.prisma.competency_unit_versions.findFirst.mockImplementation(
      async ({ where }: { where: Row }) =>
        [...rows]
          .reverse()
          .find((row) =>
            Object.entries(where).every(([key, value]) => row[key] === value),
          ) ?? null,
    );
    w.prisma.competency_unit_versions.groupBy.mockImplementation(async () => [
      {
        unit_key: 'unit-a',
        _max: {
          version_no: Math.max(...rows.map((row) => Number(row.version_no))),
        },
      },
    ]);
    const service = new TvetCompetencyUnitsService(w.shaped);
    const create = (intent: string, base: number | null, hours: boolean) =>
      service.createVersion(
        TENANT,
        'unit-a',
        versionBody(intent, base, hours) as never,
        shapeActor,
      );
    const v1 = await create(
      'd0000000-0000-4000-8000-000000000031',
      null,
      false,
    );
    const replay = await create(
      'd0000000-0000-4000-8000-000000000031',
      null,
      false,
    );
    const v2 = await create('d0000000-0000-4000-8000-000000000032', 1, true);
    expect(v1).toHaveProperty('hours', null);
    expect(v2).toHaveProperty('supersedes', Reflect.get(v1, 'id'));
    for (const body of [v1, replay, v2]) {
      expect(shape('createVersion', body)).toEqual([]);
    }
    const query = { organization_id: ORG };
    const unitPage = await service.listVersions(
      TENANT,
      'unit-a',
      query,
      shapeActor,
    );
    const allPage = await service.listVersions(TENANT, null, query, shapeActor);
    expect(unitPage.data.map((row) => row.state)).toEqual([
      'superseded',
      'draft',
    ]);
    expect(shape('listUnitVersions', unitPage)).toEqual([]);
    expect(shape('listVersions', allPage)).toEqual([]);
  });
});
