import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AcademicAssessmentReadController } from './academic-assessment-read.controller';
import {
  ACTOR,
  PERIOD,
  SCHOOL,
  SCHOOL_READER,
  TENANT,
  assessmentDouble,
  definitionRow,
  definitionVersionRow,
} from './academic-assessment-shape.spec-helper';
import { AssessmentDefinitionBindingService } from './assessment-definition-binding.service';

const scope = { tenantWide: false, organizationIds: [SCHOOL] };

/** INV-CONTRACT-023: the definition list and version history publish what the read helper returns. */
describe('INV-CONTRACT-023 assessment definition pages match their published DTO', () => {
  it('list: latest versions with responsible actors, a cursor, and an empty page', async () => {
    const one = definitionRow(1);
    const two = definitionRow(2);
    const latest = definitionVersionRow(one.id, 2);
    const service = new AssessmentDefinitionBindingService(
      assessmentDouble({
        assessment_definitions: {
          findMany: jest
            .fn()
            .mockResolvedValue([])
            .mockResolvedValueOnce([one, two]),
        },
        assessment_definition_versions: {
          findFirst: jest.fn().mockResolvedValue(latest),
        },
        assessment_definition_version_actors: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { definition_version_id: latest.id, actor_id: ACTOR },
            ]),
        },
      }),
    );
    const query = { organization_id: SCHOOL, period_id: PERIOD, limit: 1 };
    const page = await service.list(query, scope, TENANT, SCHOOL_READER);
    const empty = await service.list(query, scope, TENANT, SCHOOL_READER);
    expect(page.next_cursor).toBe(one.id);
    expect(page.items[0].responsible_actor_ids).toEqual([ACTOR]);
    expect(empty.items).toEqual([]);
    const mismatches = [page, empty].flatMap((body) =>
      routeResponseMismatches(AcademicAssessmentReadController, 'list', body),
    );
    expect(mismatches).toEqual([]);
  });

  it('versions: the first version (no supersedes) and the last page', async () => {
    const one = definitionRow(1);
    const findMany = jest
      .fn()
      .mockResolvedValueOnce([
        definitionVersionRow(one.id, 1),
        definitionVersionRow(one.id, 2),
      ])
      .mockResolvedValueOnce([definitionVersionRow(one.id, 2)]);
    const service = new AssessmentDefinitionBindingService(
      assessmentDouble({
        assessment_definitions: { findFirst: jest.fn().mockResolvedValue(one) },
        assessment_definition_versions: { findMany },
      }),
    );
    const first = await service.versions(
      one.id,
      { limit: 1 },
      scope,
      TENANT,
      SCHOOL_READER,
    );
    const last = await service.versions(
      one.id,
      { limit: 1, cursor: first.next_cursor ?? undefined },
      scope,
      TENANT,
      SCHOOL_READER,
    );
    expect(first.items[0].supersedes_version).toBeNull();
    expect(last.next_cursor).toBeNull();
    const mismatches = [first, last].flatMap((body) =>
      routeResponseMismatches(
        AcademicAssessmentReadController,
        'versions',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });
});
