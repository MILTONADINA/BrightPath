import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { RecognitionAudienceController } from './recognition-audience.controller';
import {
  AudienceAwardRow,
  RecognitionAudienceService,
} from './recognition-audience.service';

/** INV-CONTRACT-023: the audience list publishes what the service returns. */
const SCOPE = {
  tenantId: '10000000-0000-4000-8000-000000000001',
  organizationId: '70000000-0000-4000-8000-000000000001',
};
const STUDENT = '60000000-0000-4000-8000-000000000001';
const DEFINITION = 'd0000000-0000-4000-8000-000000000001';
const ROWS: AudienceAwardRow[] = [
  {
    awardId: 'a0000000-0000-4000-8000-000000000001',
    definitionId: DEFINITION,
    altText: 'Completed three reading tasks on time',
    versionNo: 1,
    supersedesId: null,
  },
  {
    awardId: 'a0000000-0000-4000-8000-000000000002',
    definitionId: DEFINITION,
    altText: null,
    versionNo: 2,
    supersedesId: 'a0000000-0000-4000-8000-000000000001',
  },
];

describe('INV-CONTRACT-023 recognition audience page matches its published DTO', () => {
  it('a page with a cursor, the last page and an empty page', async () => {
    const store = {
      listVisibleAwards: jest.fn(
        async (
          _scope: unknown,
          studentId: string,
          take: number,
          after: string | null,
        ) =>
          studentId === STUDENT
            ? ROWS.filter((r) => after === null || r.awardId > after).slice(
                0,
                take,
              )
            : [],
      ),
    };
    const service = new RecognitionAudienceService(store);
    const first = await service.listStudentAwards(SCOPE, STUDENT, 1);
    expect(first.nextCursor).not.toBeNull();
    const last = await service.listStudentAwards(
      SCOPE,
      STUDENT,
      1,
      first.nextCursor ?? undefined,
    );
    expect(last.hasMore).toBe(false);
    expect(last.items[0].corrected).toBe(true);
    const empty = await service.listStudentAwards(
      SCOPE,
      '60000000-0000-4000-8000-000000000002',
      25,
    );
    expect(empty.items).toEqual([]);
    const mismatches = [first, last, empty].flatMap((body) =>
      routeResponseMismatches(
        RecognitionAudienceController,
        'listStudentAwards',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });
});
