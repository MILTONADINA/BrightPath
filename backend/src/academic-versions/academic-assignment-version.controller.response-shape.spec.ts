import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AcademicAssignmentVersionController } from './academic-assignment-version.controller';
import { AcademicAssignmentVersionService } from './academic-assignment-version.service';
import {
  ACTOR,
  SCHOOL_SCOPE,
  TENANT,
} from './academic-versions-fixture.spec-helper';
import { shapeDouble, versionRow } from './academic-versions-shape.spec-helper';

const MODEL = 'academic_assignment_versions';

/** INV-CONTRACT-023: the assignment page publishes what the list helper returns. */
describe('INV-CONTRACT-023 academic assignment page matches its published DTO', () => {
  it('list: a page with a next cursor, the last page and an empty page', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValueOnce([versionRow(MODEL, 1), versionRow(MODEL, 2)])
      .mockResolvedValueOnce([versionRow(MODEL, 2, { version_no: 3 })])
      .mockResolvedValueOnce([]);
    const service = new AcademicAssignmentVersionService(
      shapeDouble({ [MODEL]: { findMany } }),
    );
    const list = (query: { limit?: number; cursor?: string }) =>
      service.list(ACTOR, TENANT, SCHOOL_SCOPE, query);
    const first = await list({ limit: 1 });
    const last = await list({ cursor: first.meta.nextCursor ?? undefined });
    const empty = await list({});
    expect(first.meta.nextCursor).not.toBeNull();
    expect(last.meta.nextCursor).toBeNull();
    expect(empty.data).toEqual([]);
    const mismatches = [first, last, empty].flatMap((body) =>
      routeResponseMismatches(
        AcademicAssignmentVersionController,
        'list',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });
});
