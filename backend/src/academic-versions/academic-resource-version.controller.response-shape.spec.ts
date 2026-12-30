import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AcademicResourceVersionController } from './academic-resource-version.controller';
import { AcademicResourceVersionService } from './academic-resource-version.service';
import {
  ACTOR,
  SCHOOL_SCOPE,
  TENANT,
} from './academic-versions-fixture.spec-helper';
import { shapeDouble, versionRow } from './academic-versions-shape.spec-helper';

jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantLocalDate: jest.fn().mockResolvedValue('2027-02-01'),
}));

const MODEL = 'academic_resource_versions';

/** INV-CONTRACT-023: the resource page publishes what the list helper returns. */
describe('INV-CONTRACT-023 academic resource page matches its published DTO', () => {
  it('list: a page with a next cursor, the last page and an empty page', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValueOnce([versionRow(MODEL, 1), versionRow(MODEL, 2)])
      .mockResolvedValueOnce([versionRow(MODEL, 2, { version_no: 3 })])
      .mockResolvedValueOnce([]);
    const service = new AcademicResourceVersionService(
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
      routeResponseMismatches(AcademicResourceVersionController, 'list', body),
    );
    expect(mismatches).toEqual([]);
  });
});
