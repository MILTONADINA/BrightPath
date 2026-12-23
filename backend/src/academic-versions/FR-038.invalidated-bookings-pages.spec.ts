import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ROLES_KEY } from '../auth/roles.decorator';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  Answer,
  CHANGE,
  KEY,
  ROOM,
  Row,
  booking,
  bookingId,
  storedVersion,
  world,
} from './academic-resource-version-bookings.spec-helper';
import { AcademicResourceRevalidationQueryDto } from './academic-resource-version-facility.dto';
import { AcademicResourceVersionController } from './academic-resource-version.controller';
import { AcademicResourceVersionService } from './academic-resource-version.service';
import { ACADEMIC_VERSION_PUBLISH_ROLES } from './academic-version-common.helper';
import {
  ACTOR,
  OTHER_TENANT,
  SCHOOL_SCOPE,
  SIBLING_SCHOOL,
  TENANT,
} from './academic-versions-fixture.spec-helper';

jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantLocalDate: jest.fn().mockResolvedValue('2027-02-01'),
}));
jest.setTimeout(120_000);

/**
 * BP-ACADEMIC-RESOURCE-VERSION-001 FR-038 Bound: the bookings past the first
 * 100 are read by cursor from the change's own version.
 */
const service = (w: ReturnType<typeof world>) =>
  new AcademicResourceVersionService(w.db);

const change = (w: ReturnType<typeof world>, over: Row = {}): Promise<Answer> =>
  service(w).supersede(ACTOR, TENANT, SCHOOL_SCOPE, KEY, {
    ...CHANGE,
    capacity: 20,
    ...over,
  });

const page = (
  w: ReturnType<typeof world>,
  versionNo: number,
  cursor?: string,
) =>
  service(w).invalidatedBookings(ACTOR, TENANT, SCHOOL_SCOPE, {
    resourceKey: KEY,
    versionNo,
    cursor,
  });

const many = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const at = (minute: number) =>
      `${String(7 + Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
    return booking(i + 1, '2027-03-08', at(i), at(i + 1));
  });

describe('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038: the rest of a bounded list', () => {
  it('reads every booking past the first 100 by cursor, once each, in start order', async () => {
    const w = world({ bookings: many(205) });
    const first = (await change(w)).revalidation;
    expect(first?.next_cursor).toEqual(expect.any(String));
    const second = await page(w, 2, first?.next_cursor);
    const third = await page(w, 2, second.next_cursor);
    const slots = [first, second, third].flatMap((p) =>
      (p?.bookings ?? []).map((b) => b.slot_no),
    );
    expect(slots).toEqual(Array.from({ length: 205 }, (_, i) => i + 1));
    expect([second.has_more, third.has_more]).toEqual([true, false]);
    expect(third).not.toHaveProperty('next_cursor');
    expect(second.as_of).toBe(first?.as_of);
  });

  it('a complete list carries no cursor, and its first page reads back the same', async () => {
    const w = world({ bookings: [booking(1)] });
    const first = (await change(w)).revalidation;
    expect(first).not.toHaveProperty('next_cursor');
    await expect(page(w, 2)).resolves.toEqual(first);
    expect(w.create).toHaveBeenCalledTimes(1);
  });

  it('reads the change of the named version, not of the latest one', async () => {
    const w = world({ bookings: [booking(1)] });
    await change(w);
    await change(w, {
      intent_id: '00000004-0000-4000-8000-000000000002',
      base_version_no: 2,
      name: 'Lab 1 renamed',
    });
    const answer = await page(w, 2);
    expect(answer.bookings?.map((b) => b.reasons)).toEqual([
      ['CAPACITY_REDUCED'],
    ]);
    await expect(page(w, 3)).resolves.toMatchObject({ bookings: [] });
  });

  it('an unlinked version is not determinable here too', async () => {
    const w = world({
      versions: [
        storedVersion({ status: 'superseded' }),
        storedVersion({
          id: ROOM,
          intent_id: ROOM,
          version_no: 2,
          facility_id: null,
        }),
      ],
      bookings: [booking(1)],
    });
    await expect(page(w, 2)).resolves.toEqual({
      state: 'NOT_DETERMINABLE',
      code: 'ACADEMIC_RESOURCE_FACILITY_NOT_LINKED',
    });
  });

  it.each<[string, number, Row]>([
    ['the first version, which changed nothing', 1, {}],
    ['a version number past the database integer', 2 ** 31, {}],
    ["another tenant's version", 2, { tenant_id: OTHER_TENANT }],
    ["a sibling school's version", 2, { organization_id: SIBLING_SCHOOL }],
    ["another resource's version", 2, { resource_key: ROOM }],
  ])('answers not found for %s', async (_label, versionNo, over) => {
    const w = world({
      versions: [
        storedVersion(),
        ...(versionNo === 2 ? [storedVersion({ version_no: 2, ...over })] : []),
      ],
      bookings: [booking(1)],
    });
    await expect(page(w, versionNo)).rejects.toMatchObject({
      code: 'ACADEMIC_VERSION_NOT_FOUND',
    });
    expect(w.$queryRaw).not.toHaveBeenCalled();
  });

  it('refuses a cursor that names no real instant instead of answering an empty page', async () => {
    const w = world({ bookings: [booking(1)] });
    await change(w);
    await expect(
      page(w, 2, `2027-02-30T05:00:00.000Z_${bookingId(1)}`),
    ).rejects.toMatchObject({ code: 'ACADEMIC_RESOURCE_VALUE_INVALID' });
    await expect(
      page(w, 2, `2027-13-01T05:00:00.000Z_${bookingId(1)}`),
    ).rejects.toMatchObject({ code: 'ACADEMIC_RESOURCE_VALUE_INVALID' });
  });

  it('the query DTO accepts an issued cursor and refuses any other text', async () => {
    const errors = async (query: Row) =>
      (
        await validate(
          plainToInstance(AcademicResourceRevalidationQueryDto, query),
        )
      ).length;
    const issued = `2027-03-08T05:00:00.000Z_${bookingId(1)}`;
    await expect(errors({})).resolves.toBe(0);
    await expect(errors({ cursor: issued })).resolves.toBe(0);
    await expect(errors({ cursor: '' })).resolves.toBe(1);
    await expect(errors({ cursor: bookingId(1) })).resolves.toBe(1);
    await expect(errors({ cursor: `${issued}' OR 1=1` })).resolves.toBe(1);
  });

  it('the route passes the actor, scope, version and cursor on, and nothing else', async () => {
    const answer = { state: 'DETERMINED', bookings: [] };
    const invalidatedBookings = jest.fn().mockResolvedValue(answer);
    const controller = new AcademicResourceVersionController(
      Object.assign(service(world()), { invalidatedBookings }),
    );
    const req = {
      user: { sub: ACTOR, tenant_id: TENANT },
      organizationScope: SCHOOL_SCOPE,
    };
    const cursor = `2027-03-08T05:00:00.000Z_${bookingId(1)}`;
    await expect(
      controller.invalidatedBookings(req as never, KEY, 2, { cursor }),
    ).resolves.toBe(answer);
    expect(invalidatedBookings.mock.calls).toEqual([
      [ACTOR, TENANT, SCHOOL_SCOPE, { resourceKey: KEY, versionNo: 2, cursor }],
    ]);
  });

  it('the page matches the response the route publishes', async () => {
    const w = world({ bookings: many(101) });
    const first = (await change(w)).revalidation;
    const last = await page(w, 2, first?.next_cursor);
    const mismatches = [first, last].flatMap((body) =>
      routeResponseMismatches(
        AcademicResourceVersionController,
        'invalidatedBookings',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });

  it('is read only by the roles that may make the change', () => {
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        Object.getOwnPropertyDescriptor(
          AcademicResourceVersionController.prototype,
          'invalidatedBookings',
        )?.value as object,
      ),
    ).toEqual([...ACADEMIC_VERSION_PUBLISH_ROLES]);
  });
});
