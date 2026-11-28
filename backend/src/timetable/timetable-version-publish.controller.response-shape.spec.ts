import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TimetableVersionPublishController } from './timetable-version-publish.controller';
import { TimetableVersionPublishService } from './timetable-version-publish.service';
import {
  ACTOR,
  ORG,
  SCOPE,
  TENANT,
  VERSION,
  makePrisma,
} from './timetable-version.spec-helper';

/** A whole timetable_deliveries row (every column of schema.prisma). */
const delivery = (n: number, over: Record<string, unknown> = {}) => ({
  id: `00000000-0000-4000-8000-00000000d00${n}`,
  tenant_id: TENANT,
  organization_id: ORG,
  version_id: VERSION,
  recipient_id: `00000000-0000-4000-8000-00000000e00${n}`,
  state: 'delivered',
  attempt_count: 1,
  last_failure_code: null,
  created_at: new Date('2026-09-02T09:00:00Z'),
  updated_at: new Date('2026-09-02T09:01:00Z'),
  ...over,
});

/** INV-CONTRACT-023: the delivery page publishes what `deliveries` returns. */
describe('INV-CONTRACT-023 timetable delivery page matches its published DTO', () => {
  it('deliveries: a page with a cursor (one failed delivery), the last page and an empty page', async () => {
    const prisma = makePrisma();
    prisma.timetable_versions.findFirst.mockResolvedValue({ id: VERSION });
    prisma.timetable_deliveries.findMany
      .mockResolvedValueOnce([
        delivery(1, {
          state: 'failed',
          attempt_count: 3,
          last_failure_code: 'SMS_REJECTED',
        }),
        delivery(2),
      ])
      .mockResolvedValueOnce([delivery(2)])
      .mockResolvedValueOnce([]);
    const service = new TimetableVersionPublishService(
      selectHonouringPrisma(prisma) as never,
    );
    const read = (cursor?: string) =>
      service.deliveries(ACTOR, TENANT, SCOPE, VERSION, { limit: 1, cursor });
    const first = await read();
    const last = await read(first.meta.nextCursor ?? undefined);
    const empty = await read();
    expect(first.meta.nextCursor).not.toBeNull();
    expect(last.meta.nextCursor).toBeNull();
    expect(empty.data).toEqual([]);
    const mismatches = [first, last, empty].flatMap((body) =>
      routeResponseMismatches(
        TimetableVersionPublishController,
        'deliveries',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });
});
