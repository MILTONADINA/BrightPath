/**
 * Feature 06 FR-015 (J104): allocation lifecycle.
 */
import { undeclaredResponseKeys } from '../common/validation/response-projection';
import { HostelAllocationPageDto } from './dto/tertiary-accommodation-response.dto';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { asPrisma } from '../common/testing/in-memory-where';
import {
  AccommodationStore,
  ACTOR,
  enrolment,
  NEXT_SEMESTER,
  OTHER_TENANT,
  SCHOOL,
  SEMESTER,
  SIBLING,
  student,
  TENANT,
  seen,
} from './tertiary-accommodation.spec-helper';
import { TertiaryApprovalsService } from './tertiary-approvals.service';
import { TertiaryAllocationsService } from './tertiary-allocations.service';
import { TertiaryHostelRoomsService } from './tertiary-hostel-rooms.service';
import { TertiaryHostelsService } from './tertiary-hostels.service';
import { TertiaryResidencyService } from './tertiary-residency.service';

const actor = { tenantId: TENANT, actorId: ACTOR, schools: [SCHOOL] };
// FR-019: a second person approves every draft before it is used.
const second = { ...actor, actorId: '30000000-0000-4000-8000-000000000002' };
const ARRIVED = { check_in_date: '2026-01-10' };
const LEFT = { check_out_date: '2026-03-01' };

/** Allocations as the screens leave them: drafted, then approved. */
function approved(
  drafts: TertiaryAllocationsService,
  approvals: TertiaryApprovalsService,
) {
  return {
    allocate: async (
      ...args: Parameters<TertiaryAllocationsService['allocate']>
    ) => {
      const made = await drafts.allocate(...args);
      return approvals.allocation(second, made.id, 0);
    },
    list: (...args: Parameters<TertiaryAllocationsService['list']>) =>
      drafts.list(...args),
  };
}

async function setup(capacity = 2) {
  const store = AccommodationStore.seeded();
  const prisma = asPrisma(store.client);
  const hostels = new TertiaryHostelsService(prisma);
  const rooms = new TertiaryHostelRoomsService(prisma);
  const hostel = await hostels.create(actor, {
    organization_id: SCHOOL,
    hostel_code: 'H1',
    hostel_name: 'Baobab Hall',
  });
  const approvals = new TertiaryApprovalsService(prisma);
  const room = await rooms.add(actor, hostel.id, {
    room_number: '101',
    capacity,
  });
  await approvals.hostel(second, hostel.id, seen(store, hostel.id));
  const house = (n: number, bed = 'A', semester_id = SEMESTER) => ({
    room_id: room.id,
    bed_number: bed,
    semester_id,
    student_program_enrollment_id: enrolment(n),
  });
  return {
    store,
    house,
    hostels,
    rooms,
    hostelId: hostel.id,
    roomId: room.id,
    allocations: approved(new TertiaryAllocationsService(prisma), approvals),
    residency: new TertiaryResidencyService(prisma),
  };
}

const occupancy = (store: AccommodationStore) => ({
  room: store.rows.hostel_rooms[0].current_occupants,
  hostel: store.rows.university_hostels[0].current_occupancy,
});

describe('FR-015 allocation (J104)', () => {
  it('allocates one bed, upper-cased, with no money state and no private field', async () => {
    const { store, allocations, house, hostelId, roomId } = await setup();

    const made = await allocations.allocate(actor, house(1, 'a'));

    expect(made).toEqual({
      id: made.id,
      hostel_id: hostelId,
      room_id: roomId,
      bed_number: 'A',
      semester_id: SEMESTER,
      student_program_enrollment_id: enrolment(1),
      status: 'allocated',
      check_in_date: null,
      check_out_date: null,
      // FR-019: a semester allocation takes the semester's own days.
      stay_starts_on: '2026-01-05',
      stay_ends_on: '2026-04-30',
    });
    expect(store.rows.hostel_allocations[0]).toMatchObject({
      tenant_id: TENANT,
      payment_status: null,
      amount_paid: null,
    });
    expect(store.rows.hostel_allocations[0]).not.toHaveProperty('amount_due');
    expect(store.rows.invoices).toHaveLength(0);
  });

  it('returns the same allocation for a repeated request', async () => {
    const { store, allocations, house } = await setup();
    const first = await allocations.allocate(actor, house(1));

    await expect(allocations.allocate(actor, house(1))).resolves.toEqual(first);
    expect(store.rows.hostel_allocations).toHaveLength(1);
  });

  it('gives a room of one bed to exactly one of two concurrent requests', async () => {
    const { store, allocations, house } = await setup(1);

    const results = await Promise.allSettled([
      allocations.allocate(actor, house(1, 'A')),
      allocations.allocate(actor, house(2, 'B')),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    expect(store.rows.hostel_allocations).toHaveLength(1);
  });

  it('decides the bed and the capacity without listing the room (bounded reads)', async () => {
    const { store, allocations, residency, house } = await setup();
    store.listed.length = 0;

    const made = await allocations.allocate(actor, house(1));
    await residency.checkIn(actor, made.id, ARRIVED);

    // Only the two bounded overlap reads of FR-019 (learner, room).
    expect(store.listed).toEqual(['hostel_allocations', 'hostel_allocations']);
  });

  it('matches a stored bed number literally, in any letter case', async () => {
    const { store, allocations, house } = await setup(3);
    await allocations.allocate(actor, house(1, 'B1'));
    store.rows.hostel_allocations[0].bed_number = 'b1';

    await expect(allocations.allocate(actor, house(2, 'B1'))).rejects.toThrow(
      'That bed is already allocated for the semester.',
    );
    // `_` and `%` are characters of a bed number, not wildcards.
    await expect(
      allocations.allocate(actor, house(2, 'B_')),
    ).resolves.toMatchObject({ bed_number: 'B_' });
  });

  it('refuses a full room, a taken bed in any letter case, and a second bed for one learner', async () => {
    const { allocations, house } = await setup(2);
    await allocations.allocate(actor, house(1, 'A'));

    await expect(allocations.allocate(actor, house(2, 'a'))).rejects.toThrow(
      'That bed is already allocated for the semester.',
    );
    await expect(allocations.allocate(actor, house(1, 'B'))).rejects.toThrow(
      'The learner already holds a bed for the semester.',
    );
    await allocations.allocate(actor, house(2, 'B'));
    await expect(allocations.allocate(actor, house(3, 'C'))).rejects.toThrow(
      'The room is full for the semester.',
    );
    await expect(
      allocations.allocate(actor, house(3, 'C', NEXT_SEMESTER)),
    ).resolves.toMatchObject({ status: 'allocated' });
  });

  it.each([
    [
      'a learner of another school',
      (s: AccommodationStore) => (s.rows.students[0].organization_id = SIBLING),
      NotFoundException,
    ],
    [
      'a withdrawn learner',
      (s: AccommodationStore) => (s.rows.students[0].deleted_at = new Date()),
      NotFoundException,
    ],
    [
      'an enrolment that is not active',
      (s: AccommodationStore) =>
        (s.rows.student_program_enrollments[0].status = 'deferred'),
      NotFoundException,
    ],
    [
      'an enrolment of another tenant',
      (s: AccommodationStore) =>
        (s.rows.student_program_enrollments[0].tenant_id = OTHER_TENANT),
      NotFoundException,
    ],
    [
      'a semester of another tenant',
      (s: AccommodationStore) => (s.rows.semesters[0].tenant_id = OTHER_TENANT),
      NotFoundException,
    ],
    [
      'a retired hostel',
      (s: AccommodationStore) =>
        (s.rows.university_hostels[0].is_active = false),
      ConflictException,
    ],
    [
      'a closed room',
      (s: AccommodationStore) => (s.rows.hostel_rooms[0].is_available = false),
      ConflictException,
    ],
  ])('refuses %s', async (_, spoil, refusal) => {
    const { store, allocations, house } = await setup();
    spoil(store);

    await expect(allocations.allocate(actor, house(1))).rejects.toThrow(
      refusal,
    );
    expect(store.rows.hostel_allocations).toHaveLength(0);
  });

  it('answers not found for a room of a school outside the scope', async () => {
    const { allocations, house } = await setup();

    await expect(
      allocations.allocate({ ...actor, schools: [SIBLING] }, house(1)),
    ).rejects.toThrow(NotFoundException);
  });

  it('lists only the schools in scope, filtered and paged', async () => {
    const { allocations, house, hostelId } = await setup(3);
    await allocations.allocate(actor, house(1, 'A'));
    await allocations.allocate(actor, house(2, 'B'));
    await allocations.allocate(actor, house(3, 'C', NEXT_SEMESTER));

    const page = await allocations.list(actor, {
      hostel_id: hostelId,
      semester_id: SEMESTER,
      limit: 1,
    });

    expect(page.meta).toMatchObject({ total: 2, limit: 1, hasMore: true });
    expect(page.pagination).toBe('LIVE_KEYSET');
    expect(undeclaredResponseKeys(HostelAllocationPageDto, page)).toEqual([]);
    expect(page.data[0]).not.toHaveProperty('payment_status');
    await expect(
      allocations.list({ ...actor, schools: [SIBLING] }, {}),
    ).resolves.toMatchObject({ data: [], meta: { total: 0 } });
    await expect(
      allocations.list({ ...actor, tenantId: OTHER_TENANT }, {}),
    ).resolves.toMatchObject({ data: [] });
  });
});

describe('FR-015 check-in, check-out and cancellation (J104)', () => {
  it('records an observed check-in once and counts the occupant', async () => {
    const { store, allocations, residency, house } = await setup();
    const made = await allocations.allocate(actor, house(1));

    const first = await residency.checkIn(actor, made.id, ARRIVED);

    expect(first).toMatchObject({
      status: 'checked_in',
      check_in_date: '2026-01-10',
    });
    expect(occupancy(store)).toEqual({ room: 1, hostel: 1 });
    await expect(residency.checkIn(actor, made.id, ARRIVED)).resolves.toEqual(
      first,
    );
    await expect(
      residency.checkIn(actor, made.id, { check_in_date: '2026-01-11' }),
    ).rejects.toThrow(ConflictException);
  });

  it('refuses a check-in or check-out dated after the school day', async () => {
    const { allocations, residency, house } = await setup();
    const made = await allocations.allocate(actor, house(1));

    await expect(
      residency.checkIn(actor, made.id, { check_in_date: '2999-01-01' }),
    ).rejects.toThrow(BadRequestException);
    await residency.checkIn(actor, made.id, ARRIVED);
    await expect(
      residency.checkOut(actor, made.id, { check_out_date: '2999-01-01' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('refuses a check-in while the bed or the room is still physically occupied', async () => {
    const { allocations, residency, house } = await setup(1);
    const earlier = await allocations.allocate(actor, house(1));
    await residency.checkIn(actor, earlier.id, ARRIVED);
    const next = await allocations.allocate(
      actor,
      house(2, 'A', NEXT_SEMESTER),
    );
    const other = await setup(1);
    const first = await other.allocations.allocate(actor, other.house(1, 'A'));
    await other.residency.checkIn(actor, first.id, ARRIVED);
    const second = await other.allocations.allocate(
      actor,
      other.house(2, 'B', NEXT_SEMESTER),
    );

    await expect(residency.checkIn(actor, next.id, ARRIVED)).rejects.toThrow(
      'That bed is still occupied.',
    );
    await expect(
      other.residency.checkIn(actor, second.id, ARRIVED),
    ).rejects.toThrow('The room is still fully occupied.');
  });

  it('refuses a check-in for a withdrawn learner but still lets the bed be released', async () => {
    const { store, allocations, residency, house } = await setup();
    const arriving = await allocations.allocate(actor, house(1, 'A'));
    const resident = await allocations.allocate(actor, house(2, 'B'));
    await residency.checkIn(actor, resident.id, ARRIVED);
    for (const row of store.rows.students) row.deleted_at = new Date();

    await expect(
      residency.checkIn(actor, arriving.id, ARRIVED),
    ).rejects.toThrow(NotFoundException);
    await expect(residency.cancel(actor, arriving.id)).resolves.toMatchObject({
      status: 'cancelled',
    });
    await expect(
      residency.checkOut(actor, resident.id, LEFT),
    ).resolves.toMatchObject({ status: 'checked_out' });
  });

  it('records check-out once, never before check-in, and keeps the history', async () => {
    const { store, allocations, residency, house } = await setup();
    const made = await allocations.allocate(actor, house(1));

    await expect(residency.checkOut(actor, made.id, LEFT)).rejects.toThrow(
      ConflictException,
    );
    await residency.checkIn(actor, made.id, ARRIVED);
    await expect(
      residency.checkOut(actor, made.id, { check_out_date: '2026-01-09' }),
    ).rejects.toThrow(BadRequestException);
    const out = await residency.checkOut(actor, made.id, LEFT);

    expect(out).toMatchObject({
      status: 'checked_out',
      check_in_date: '2026-01-10',
      check_out_date: '2026-03-01',
      bed_number: 'A',
    });
    expect(occupancy(store)).toEqual({ room: 0, hostel: 0 });
    await expect(residency.checkOut(actor, made.id, LEFT)).resolves.toEqual(
      out,
    );
    await expect(residency.checkIn(actor, made.id, ARRIVED)).rejects.toThrow(
      ConflictException,
    );
  });

  it('cancels an allocation, frees the bed and keeps the bed number in the audit fact', async () => {
    const { store, allocations, residency, house } = await setup();
    const made = await allocations.allocate(actor, house(1));

    const cancelled = await residency.cancel(actor, made.id);

    expect(cancelled).toMatchObject({ status: 'cancelled', bed_number: null });
    await expect(residency.cancel(actor, made.id)).resolves.toEqual(cancelled);
    expect(store.rows.audit_logs).toContainEqual(
      expect.objectContaining({
        action: 'tertiary.hostel_allocation.cancelled',
        resource_id: made.id,
        changes: { bed_number: 'A' },
      }),
    );
    await expect(
      allocations.allocate(actor, house(2, 'A')),
    ).resolves.toMatchObject({ bed_number: 'A' });
    expect(store.rows.hostel_allocations).toHaveLength(2);
  });

  it('does not cancel after check-in', async () => {
    const { allocations, residency, house } = await setup();
    const made = await allocations.allocate(actor, house(1));
    await residency.checkIn(actor, made.id, ARRIVED);

    await expect(residency.cancel(actor, made.id)).rejects.toThrow(
      ConflictException,
    );
  });

  it('answers not found to another school or tenant for every transition', async () => {
    const { store, allocations, residency, house } = await setup();
    const made = await allocations.allocate(actor, house(1));
    const before = JSON.stringify(store.rows);

    for (const stranger of [
      { ...actor, schools: [SIBLING] },
      { ...actor, tenantId: OTHER_TENANT },
    ]) {
      await expect(
        residency.checkIn(stranger, made.id, ARRIVED),
      ).rejects.toThrow(NotFoundException);
      await expect(residency.checkOut(stranger, made.id, LEFT)).rejects.toThrow(
        NotFoundException,
      );
      await expect(residency.cancel(stranger, made.id)).rejects.toThrow(
        NotFoundException,
      );
    }
    expect(JSON.stringify(store.rows)).toBe(before);
    expect(student(1)).toBe(store.rows.students[0].id);
  });
});

describe('FR-019 semester and dated stays share one calendar (J104)', () => {
  const dated = (roomId: string, n: number, bed = 'A') => ({
    room_id: roomId,
    bed_number: bed,
    stay_starts_on: '2026-02-01',
    stay_ends_on: '2026-02-10',
    student_program_enrollment_id: enrolment(n),
  });

  it.each([
    ['another learner the same bed', 1, 2, 'A', /bed is taken/],
    ['another learner the full room', 1, 2, 'B', /room is full/],
    ['the same learner a second bed', 2, 1, 'B', /already has a stay/],
  ])(
    'refuses %s whichever kind came first',
    async (_, capacity, other, bed, said) => {
      for (const datedFirst of [true, false]) {
        const { allocations, house, roomId } = await setup(capacity);
        const kinds = [dated(roomId, 1), house(1)];
        const [first, then] = datedFirst ? kinds : [...kinds].reverse();
        await allocations.allocate(actor, first);
        const second_ = {
          ...then,
          bed_number: bed,
          student_program_enrollment_id: enrolment(other),
        };
        await expect(allocations.allocate(actor, second_)).rejects.toThrow(
          said,
        );
      }
    },
  );

  it("records a semester allocation with the semester's own days", async () => {
    const { allocations, house, store } = await setup();
    await allocations.allocate(actor, house(1));
    expect(store.rows.hostel_allocations[0]).toMatchObject({
      stay_starts_on: new Date('2026-01-05'),
      stay_ends_on: new Date('2026-04-30'),
    });
  });
});
