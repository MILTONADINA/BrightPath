import { AcademicResourceVersionService } from './academic-resource-version.service';
import {
  Answer,
  Booking,
  CHANGE,
  CHANGED_AT,
  KEY,
  NEW_ROOM,
  OTHER_SCHOOL_OF_OTHER_TENANT,
  ROOM,
  SIBLING_ROOM,
  UNOWNED_ROOM,
  Row,
  booking,
  bookingId,
  storedVersion,
  versionId,
  world,
} from './academic-resource-version-bookings.spec-helper';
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
 * BP-ACADEMIC-RESOURCE-VERSION-001 FR-038: a resource change reports the future
 * bookings it invalidates. 2027-03-08 is a Monday; the change is recorded at
 * CHANGED_AT and every stored booking was made before it unless stated.
 */
const change = async (
  w: ReturnType<typeof world>,
  over: Row = {},
): Promise<Answer> => {
  const dto = { ...CHANGE, ...over };
  return new AcademicResourceVersionService(w.db).supersede(
    ACTOR,
    TENANT,
    SCHOOL_SCOPE,
    KEY,
    dto,
  );
};

const listed = (answer: Answer) =>
  (answer.revalidation?.bookings ?? []).map((b) => [
    b.reservation_id,
    b.reasons,
  ]);

const window = (starts_at: string, ends_at: string, weekday = 1) => ({
  weekday,
  starts_at,
  ends_at,
});

/** Changes nothing but the capacity, which lists every booking in force. */
const shrink = { capacity: 20 };

describe('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038: which changes invalidate a booking', () => {
  it('availability: lists a booking outside the new windows with its version, slot and interval, and no other', async () => {
    const w = world({
      bookings: [booking(1), booking(2, '2027-03-08', '11:00', '12:00')],
    });
    const answer = await change(w, {
      availability: [window('10:00', '17:00')],
    });
    expect(answer.revalidation).toEqual({
      state: 'DETERMINED',
      as_of: CHANGED_AT,
      limit: 100,
      has_more: false,
      bookings: [
        {
          reservation_id: bookingId(1),
          timetable_version_id: versionId(1),
          slot_no: 1,
          facility_id: ROOM,
          starts_at: '2027-03-08T05:00:00.000Z',
          ends_at: '2027-03-08T06:00:00.000Z',
          reasons: ['OUTSIDE_AVAILABILITY'],
        },
      ],
    });
  });

  it('availability: the whole interval must fit; touching windows join and a gap does not', async () => {
    const w = world({
      bookings: [
        booking(1, '2027-03-08', '08:00', '09:00'),
        booking(2, '2027-03-08', '09:30', '10:30'),
        booking(3, '2027-03-09', '08:00', '09:00'),
      ],
    });
    const answer = await change(w, {
      availability: [
        window('08:30', '09:00'),
        window('08:00', '08:30'),
        window('09:30', '10:00'),
        window('10:05', '11:00'),
      ],
    });
    expect(listed(answer)).toEqual([
      [bookingId(2), ['OUTSIDE_AVAILABILITY']],
      [bookingId(3), ['OUTSIDE_AVAILABILITY']],
    ]);
  });

  it('availability: a version that declares no window lists every booking as not judged', async () => {
    const answer = await change(world({ bookings: [booking(1)] }), {
      availability: [],
    });
    expect(listed(answer)).toEqual([
      [bookingId(1), ['AVAILABILITY_NOT_DECLARED']],
    ]);
  });

  it('availability: a booking that crosses midnight lies inside no weekday window', async () => {
    const overnight = {
      n: 1,
      from: '2027-03-08 23:00',
      to: '2027-03-09 01:00',
    };
    const answer = await change(world({ bookings: [overnight] }), {
      availability: [window('00:00', '23:59'), window('00:00', '23:59', 2)],
    });
    expect(listed(answer)).toEqual([[bookingId(1), ['OUTSIDE_AVAILABILITY']]]);
  });

  it('capacity: a lower capacity lists every booking for revalidation', async () => {
    const answer = await change(world({ bookings: [booking(1)] }), shrink);
    expect(listed(answer)).toEqual([[bookingId(1), ['CAPACITY_REDUCED']]]);
  });

  it('kind: a changed resource kind lists every booking for revalidation', async () => {
    const answer = await change(world({ bookings: [booking(1)] }), {
      resource_kind: 'classroom',
    });
    expect(listed(answer)).toEqual([[bookingId(1), ['KIND_CHANGED']]]);
  });

  it('safety: an unverified assertion lists every booking', async () => {
    const answer = await change(world({ bookings: [booking(1)] }), {
      safety_assertions: [{ kind: 'gas', expires_on: '2027-03-08' }],
    });
    expect(listed(answer)).toEqual([
      [bookingId(1), ['SAFETY_ASSERTION_UNVERIFIED']],
    ]);
  });

  it('safety: an assertion that expires before the booked day lists it as expired', async () => {
    const answer = await change(
      world({ bookings: [booking(1), booking(2, '2027-03-15')] }),
      { safety_assertions: [{ kind: 'gas', expires_on: '2027-03-10' }] },
    );
    expect(listed(answer)).toEqual([
      [bookingId(1), ['SAFETY_ASSERTION_UNVERIFIED']],
      [bookingId(2), ['SAFETY_ASSERTION_EXPIRED']],
    ]);
  });

  it('link: a moved link lists the bookings of the room left behind and of the new room', async () => {
    const answer = await change(
      world({
        bookings: [
          booking(1),
          booking(2, '2027-03-09', '08:00', '09:00', { facility: NEW_ROOM }),
        ],
      }),
      { facility_id: NEW_ROOM },
    );
    expect(listed(answer)).toEqual([
      [bookingId(1), ['FACILITY_LINK_CHANGED']],
      [bookingId(2), ['FACILITY_LINK_CHANGED']],
    ]);
  });

  it('link: a first link lists the bookings the linked room already has', async () => {
    const answer = await change(
      world({
        versions: [storedVersion({ facility_id: null })],
        bookings: [booking(1)],
      }),
      { facility_id: ROOM },
    );
    expect(listed(answer)).toEqual([[bookingId(1), ['FACILITY_LINK_CHANGED']]]);
  });

  it('compares with the superseded version of this tenant and school only', async () => {
    const answer = await change(
      world({
        versions: [
          storedVersion({ tenant_id: OTHER_TENANT, capacity: 1 }),
          storedVersion({ organization_id: SIBLING_SCHOOL, capacity: 1 }),
          storedVersion({
            id: NEW_ROOM,
            intent_id: NEW_ROOM,
            resource_key: ROOM,
            capacity: 1,
          }),
          storedVersion(),
        ],
        bookings: [booking(1)],
      }),
      shrink,
    );
    expect(listed(answer)).toEqual([[bookingId(1), ['CAPACITY_REDUCED']]]);
  });

  it('link: a moved link never lists the booking of a third room', async () => {
    const answer = await change(
      world({
        bookings: [
          booking(1),
          booking(2, '2027-03-09', '08:00', '09:00', {
            facility: UNOWNED_ROOM,
          }),
        ],
      }),
      { facility_id: NEW_ROOM },
    );
    expect(listed(answer)).toEqual([[bookingId(1), ['FACILITY_LINK_CHANGED']]]);
  });

  it('compares with the version it superseded, not an earlier one', async () => {
    const answer = await change(
      world({
        versions: [
          storedVersion({ capacity: 10, status: 'superseded' }),
          storedVersion({ id: NEW_ROOM, intent_id: NEW_ROOM, version_no: 2 }),
        ],
        bookings: [booking(1)],
      }),
      { ...shrink, base_version_no: 2 },
    );
    expect(listed(answer)).toEqual([[bookingId(1), ['CAPACITY_REDUCED']]]);
  });

  it('a change that invalidates nothing answers an empty list for a linked resource', async () => {
    const answer = await change(world({ bookings: [booking(1)] }), {
      name: 'Lab 1 renamed',
      capacity: 40,
    });
    expect(answer.revalidation).toEqual({
      state: 'DETERMINED',
      as_of: CHANGED_AT,
      limit: 100,
      has_more: false,
      bookings: [],
    });
  });

  it('an unlinked resource is not determinable and never answers an empty list', async () => {
    const w = world({
      versions: [storedVersion({ facility_id: null })],
      bookings: [booking(1)],
    });
    const answer = await change(w, shrink);
    expect(answer.revalidation).toEqual({
      state: 'NOT_DETERMINABLE',
      code: 'ACADEMIC_RESOURCE_FACILITY_NOT_LINKED',
    });
    expect(answer.revalidation).not.toHaveProperty('bookings');
    expect(w.$queryRaw).not.toHaveBeenCalled();
  });
});

describe('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038: a stored value that cannot be read', () => {
  const monday = { weekday: 1, starts_at: '07:00', ends_at: '18:00' };

  it.each<[string, Row]>([
    ['safety assertion that is a bare string', { safety_assertions: ['gas'] }],
    ['safety assertion that is a number', { safety_assertions: [7] }],
    ['window with no time', { availability: [{ ...monday, ends_at: 5 }] }],
    [
      'window with an impossible time',
      { availability: [{ ...monday, ends_at: '99:99' }] },
    ],
    [
      'window with no weekday',
      { availability: [{ ...monday, weekday: true }] },
    ],
  ])('a %s lists the booking, never an empty list', async (_label, stored) => {
    const w = world({ bookings: [booking(1)] });
    const harmless = { capacity: 40 };
    expect(listed(await change(w, harmless))).toEqual([]);
    // The replay reads the stored row again.
    Object.assign(w.versions[1], stored);
    const replay = await change(w, harmless);
    expect(listed(replay).map(([id]) => id)).toEqual([bookingId(1)]);
  });
});

describe('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038: compared with what governed the booked day', () => {
  const JUNE = new Date('2027-06-01T00:00:00.000Z');
  /** v1 from January, then v2 appended with a later `effective_from`. */
  const laterDated = (v2: Row, v1: Row = {}) => [
    storedVersion({ status: 'superseded', ...v1 }),
    storedVersion({
      id: NEW_ROOM,
      intent_id: NEW_ROOM,
      version_no: 2,
      effective_from: JUNE,
      ...v2,
    }),
  ];
  const restate = async (
    versions: Row[],
    bookings: Booking[],
    over: Row = {},
  ) =>
    listed(
      await change(world({ versions, bookings }), {
        base_version_no: 2,
        ...over,
      }),
    );
  const marchAndJuly = [booking(1), booking(2, '2027-07-05')];

  it('capacity: a later-dated version does not hide a reduction for an earlier day', async () => {
    await expect(
      restate(laterDated({ capacity: 10 }), marchAndJuly, { capacity: 20 }),
    ).resolves.toEqual([[bookingId(1), ['CAPACITY_REDUCED']]]);
  });

  it('kind: a later-dated version does not hide a changed kind for an earlier day', async () => {
    await expect(
      restate(laterDated({ resource_kind: 'classroom' }), marchAndJuly, {
        resource_kind: 'classroom',
      }),
    ).resolves.toEqual([[bookingId(1), ['KIND_CHANGED']]]);
  });

  it('link: a room moved from June and restated from January lists the bookings it moves', async () => {
    const at = (n: number, date: string, facility: string) =>
      booking(n, date, '08:00', '09:00', { facility });
    await expect(
      restate(laterDated({ facility_id: NEW_ROOM }), [
        at(1, '2027-03-08', ROOM),
        at(2, '2027-07-05', NEW_ROOM),
        at(3, '2027-03-09', NEW_ROOM),
        at(4, '2027-07-06', ROOM),
      ]),
    ).resolves.toEqual([
      [bookingId(1), ['FACILITY_LINK_CHANGED']],
      [bookingId(3), ['FACILITY_LINK_CHANGED']],
    ]);
  });

  it('a booking on a day no earlier version covered is listed, never passed', async () => {
    const w = world({
      versions: [
        storedVersion({
          effective_from: new Date('2027-09-01T00:00:00.000Z'),
        }),
      ],
      bookings: [booking(1), booking(2, '2027-10-04')],
    });
    expect(listed(await change(w))).toEqual([
      [bookingId(1), ['FACILITY_LINK_CHANGED']],
    ]);
  });

  it('a booking that runs into a later-dated room is compared with that version too', async () => {
    const overnight = {
      n: 1,
      from: '2027-05-31 23:00',
      to: '2027-06-01 01:00',
      facility: NEW_ROOM,
    };
    await expect(
      restate(laterDated({ facility_id: NEW_ROOM }), [overnight], {
        facility_id: ROOM,
      }),
    ).resolves.toEqual([[bookingId(1), ['FACILITY_LINK_CHANGED']]]);
  });

  it('reads every earlier version, past one page of them', async () => {
    const future = new Date('2028-01-01T00:00:00.000Z');
    const versions = [
      storedVersion({ status: 'superseded' }),
      ...Array.from({ length: 101 }, (_, i) => {
        const id = `00000005-0000-4000-8000-${String(1000 + i).padStart(12, '0')}`;
        return storedVersion({
          id,
          intent_id: id,
          version_no: i + 2,
          capacity: 5,
          effective_from: future,
          status: i === 100 ? 'published' : 'superseded',
        });
      }),
    ];
    const answer = await change(world({ versions, bookings: [booking(1)] }), {
      base_version_no: 102,
      capacity: 20,
    });
    expect(listed(answer)).toEqual([[bookingId(1), ['CAPACITY_REDUCED']]]);
  });

  it('refuses past the materialisation ceiling, never judging part of the history', async () => {
    const w = world({ bookings: [booking(1)] });
    // 2,000 full pages are exactly the 200,000-row ceiling; one more is past it.
    const page = Array.from({ length: 100 }, () => storedVersion());
    let reads = 0;
    w.findMany.mockImplementation(() =>
      Promise.resolve(++reads <= 2001 ? page : []),
    );
    await expect(change(w)).rejects.toThrow('materialisation ceiling');
    expect(w.create).toHaveBeenCalledTimes(1);
  });
});

describe('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038: what counts as a future booking in force', () => {
  const kept = booking(1);
  const only = async (other: Booking, over: Row = {}) =>
    (
      await change(world({ bookings: [kept, other] }), { ...shrink, ...over })
    ).revalidation?.bookings?.map((b) => b.reservation_id);

  it.each<[string, Booking]>([
    ['a booking that had ended', booking(2, '2027-01-25')],
    [
      'a booking released before the change',
      booking(2, '2027-03-09', '08:00', '09:00', {
        releasedAt: '2027-01-20T00:00:00Z',
      }),
    ],
    // Today's publish and withdraw functions never write this pair; the schema
    // allows it, and the release alone must keep the booking out.
    [
      'a released booking whose withdrawal fact takes effect later',
      booking(2, '2027-03-09', '08:00', '09:00', {
        releasedAt: '2027-01-20T00:00:00Z',
        withdrawal: {
          recordedAt: '2027-01-19T00:00:00Z',
          effectiveAt: '2027-04-01T00:00:00Z',
        },
      }),
    ],
    [
      'a booking made after the change',
      booking(2, '2027-03-09', '08:00', '09:00', {
        createdAt: '2027-02-01T09:00:01Z',
      }),
    ],
    [
      'a booking withdrawn and effective before the change but not yet released',
      booking(2, '2027-03-09', '08:00', '09:00', {
        withdrawal: {
          recordedAt: '2027-01-20T00:00:00Z',
          effectiveAt: '2027-01-21T00:00:00Z',
        },
      }),
    ],
    [
      'a staff claim on the same id',
      booking(2, '2027-03-09', '08:00', '09:00', { kind: 'staff' }),
    ],
    [
      'a cohort claim on the same id',
      booking(2, '2027-03-09', '08:00', '09:00', { kind: 'cohort' }),
    ],
    [
      'a booking of another facility',
      booking(2, '2027-03-09', '08:00', '09:00', { facility: SIBLING_ROOM }),
    ],
    [
      "another tenant's booking",
      booking(2, '2027-03-09', '08:00', '09:00', { tenant: OTHER_TENANT }),
    ],
    [
      "another tenant's booking in its own school",
      booking(2, '2027-03-09', '08:00', '09:00', {
        tenant: OTHER_TENANT,
        school: OTHER_SCHOOL_OF_OTHER_TENANT,
      }),
    ],
    [
      "another school's booking",
      booking(2, '2027-03-09', '08:00', '09:00', { school: SIBLING_SCHOOL }),
    ],
  ])('never lists %s', async (_label, other) => {
    await expect(only(other)).resolves.toEqual([bookingId(1)]);
  });

  it('never lists a booking before the new version takes effect', async () => {
    await expect(
      only(booking(2, '2027-02-26'), { effective_from: '2027-03-01' }),
    ).resolves.toEqual([bookingId(1)]);
  });

  // Nairobi is UTC+3: local midnight on 1 March is 21:00 UTC on 28 February.
  it('takes effect at local midnight of the timetable, not at UTC midnight', async () => {
    const eve = {
      n: 2,
      from: '2027-02-28 23:00',
      to: '2027-03-01 00:00',
    };
    const firstNight = booking(3, '2027-03-01', '00:30', '01:30');
    const answer = await change(world({ bookings: [kept, eve, firstNight] }), {
      ...shrink,
      effective_from: '2027-03-01',
    });
    expect(listed(answer).map(([id]) => id)).toEqual([
      bookingId(3),
      bookingId(1),
    ]);
  });

  it.each<[string, Booking]>([
    [
      'a resource claim on the linked facility',
      booking(2, '2027-03-09', '08:00', '09:00', { kind: 'resource' }),
    ],
    [
      'a booking released after the change',
      booking(2, '2027-03-09', '08:00', '09:00', {
        releasedAt: '2027-02-02T00:00:00Z',
      }),
    ],
    [
      'a booking whose withdrawal is not effective yet',
      booking(2, '2027-03-09', '08:00', '09:00', {
        withdrawal: {
          recordedAt: '2027-01-20T00:00:00Z',
          effectiveAt: '2027-04-01T00:00:00Z',
        },
      }),
    ],
    [
      'a booking withdrawn only after the change',
      booking(2, '2027-03-09', '08:00', '09:00', {
        withdrawal: {
          recordedAt: '2027-02-02T00:00:00Z',
          effectiveAt: '2027-01-21T00:00:00Z',
        },
      }),
    ],
    [
      'a booking in progress when the change was recorded',
      booking(2, '2027-02-01', '11:30', '12:30'),
    ],
  ])('lists %s', async (_label, other) => {
    const ids = await only(other);
    expect(ids).toHaveLength(2);
    expect(ids).toContain(bookingId(2));
  });

  it('carries the tenant and school predicate on every table it reads', async () => {
    const w = world({ bookings: [kept] });
    await change(w, shrink);
    const sql = (w.queries[0] ?? '').replace(/\s+/g, ' ');
    for (const predicate of [
      /av\.id = \$\d+::uuid/,
      /av\.tenant_id = \$\d+::uuid/,
      /av\.organization_id = \$\d+::uuid/,
      /r\.tenant_id = \$\d+::uuid/,
      /r\.organization_id = \$\d+::uuid/,
      /tv\.tenant_id = r\.tenant_id/,
      /tv\.organization_id = r\.organization_id/,
      /w\.tenant_id = r\.tenant_id/,
      /w\.organization_id = r\.organization_id/,
    ]) {
      expect(sql).toMatch(predicate);
    }
  });
});

describe('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038: bound, replay and no rewrite', () => {
  const many = (count: number, date = '2027-03-08') =>
    Array.from({ length: count }, (_, i) => {
      const at = (minute: number) =>
        `${String(7 + Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
      return booking(i + 1, date, at(i), at(i + 1));
    });

  it('returns at most 100 bookings in start order and says there are more', async () => {
    const answer = await change(world({ bookings: many(101) }), shrink);
    expect(answer.revalidation).toMatchObject({ limit: 100, has_more: true });
    expect(answer.revalidation?.bookings?.map((b) => b.slot_no)).toEqual(
      Array.from({ length: 100 }, (_, i) => i + 1),
    );
  });

  it('exactly 100 bookings are complete', async () => {
    const answer = await change(world({ bookings: many(100) }), shrink);
    expect(answer.revalidation).toMatchObject({ has_more: false });
    expect(answer.revalidation?.bookings).toHaveLength(100);
  });

  it('finds an invalidated booking behind more than one read of fitting bookings', async () => {
    const w = world({
      bookings: [...many(520), booking(900, '2027-03-09')],
    });
    const answer = await change(w, {
      availability: [window('07:00', '18:00')],
    });
    expect(listed(answer)).toEqual([
      [bookingId(900), ['OUTSIDE_AVAILABILITY']],
    ]);
    expect(w.$queryRaw.mock.calls.length).toBeGreaterThan(1);
  });

  it('a replay returns the same version and list after a later booking and a release', async () => {
    const bookings = [booking(1), booking(2, '2027-03-09')];
    const w = world({ bookings });
    const first = await change(w, shrink);
    bookings[0] = booking(1, '2027-03-08', '08:00', '09:00', {
      releasedAt: '2027-02-03T00:00:00Z',
    });
    bookings.push(
      booking(3, '2027-03-10', '08:00', '09:00', {
        createdAt: '2027-02-04T00:00:00Z',
      }),
    );
    const replay = await change(w, shrink);
    expect(listed(first).map(([id]) => id)).toEqual([
      bookingId(1),
      bookingId(2),
    ]);
    expect(replay.revalidation).toEqual(first.revalidation);
    expect(replay.version_no).toBe(first.version_no);
    expect(w.create).toHaveBeenCalledTimes(1);
  });

  // The stated exception (FR-038 Instant): these rows commit after the first
  // answer but carry a time before the change. Nothing stored can prevent it.
  it('a timetable write in flight at the change can alter a later replay', async () => {
    const bookings = [booking(1)];
    const w = world({ bookings });
    const first = await change(w, shrink);
    bookings[0] = booking(1, '2027-03-08', '08:00', '09:00', {
      releasedAt: '2027-02-01T08:59:59Z',
    });
    bookings.push(
      booking(2, '2027-03-09', '08:00', '09:00', {
        createdAt: '2027-02-01T08:59:59Z',
      }),
    );
    const replay = await change(w, shrink);
    expect(listed(first).map(([id]) => id)).toEqual([bookingId(1)]);
    expect(listed(replay).map(([id]) => id)).toEqual([bookingId(2)]);
  });

  it('writes no reservation, timetable version or slot and reads in a read-only transaction', async () => {
    const w = world({ bookings: [booking(1)] });
    const answer = await change(w, shrink);
    expect(listed(answer)).toHaveLength(1);
    const forbidden = Object.values(w.timetable).flatMap((model) =>
      Object.values(model),
    );
    for (const write of [...forbidden, w.$executeRaw, w.$executeRawUnsafe]) {
      expect(write).not.toHaveBeenCalled();
    }
    expect(w.create).toHaveBeenCalledTimes(1);
    expect(w.updateMany).toHaveBeenCalledTimes(1);
    expect(w.queries.join(' ')).not.toMatch(
      /\b(insert|update|delete|truncate|merge)\b/i,
    );
  });
});
