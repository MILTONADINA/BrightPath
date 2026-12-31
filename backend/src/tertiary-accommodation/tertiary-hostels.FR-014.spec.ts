/**
 * Feature 06 FR-014 (J088): hostel and room lifecycle.
 */
import { undeclaredResponseKeys } from '../common/validation/response-projection';
import {
  HostelRoomPageDto,
  HostelViewDto,
} from './dto/tertiary-accommodation-response.dto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { asPrisma } from '../common/testing/in-memory-where';
import {
  AccommodationStore,
  ACTOR,
  enrolment,
  OTHER_TENANT,
  SCHOOL,
  SEMESTER,
  SIBLING,
  TENANT,
  seen,
} from './tertiary-accommodation.spec-helper';
import { TertiaryHostelChangesService } from './tertiary-hostel-changes.service';
import { TertiaryApprovalsService } from './tertiary-approvals.service';
import { TertiaryAllocationsService } from './tertiary-allocations.service';
import { TertiaryHostelRoomsService } from './tertiary-hostel-rooms.service';
import { TertiaryHostelsService } from './tertiary-hostels.service';
import { TertiaryHousingReadsService } from './tertiary-housing-reads.service';
import { TertiaryResidencyService } from './tertiary-residency.service';

const actor = { tenantId: TENANT, actorId: ACTOR, schools: [SCHOOL] };
const second = { ...actor, actorId: '30000000-0000-4000-8000-000000000002' };
const sibling = { ...actor, schools: [SIBLING] };
const foreigner = { ...actor, tenantId: OTHER_TENANT };
const hostel = {
  organization_id: SCHOOL,
  hostel_code: 'H1',
  hostel_name: 'Baobab Hall',
};

function setup() {
  const store = AccommodationStore.seeded();
  const prisma = asPrisma(store.client);
  return {
    store,
    hostels: new TertiaryHostelsService(prisma),
    rooms: new TertiaryHostelRoomsService(prisma),
    allocations: new TertiaryAllocationsService(prisma),
    residency: new TertiaryResidencyService(prisma),
    approvals: new TertiaryApprovalsService(prisma),
  };
}

async function withRoom() {
  const world = setup();
  const created = await world.hostels.create(actor, hostel);
  const room = await world.rooms.add(actor, created.id, {
    room_number: '101',
    capacity: 2,
  });
  return { ...world, hostelId: created.id, roomId: room.id };
}

const house = (roomId: string, n: number, bed = 'A') => ({
  room_id: roomId,
  bed_number: bed,
  semester_id: SEMESTER,
  student_program_enrollment_id: enrolment(n),
});

describe('FR-014 hostel lifecycle (J088)', () => {
  it('creates an active hostel for the school with zero totals and audits it', async () => {
    const { store, hostels } = setup();

    await expect(hostels.create(actor, hostel)).resolves.toMatchObject({
      organization_id: SCHOOL,
      hostel_code: 'H1',
      is_active: true,
      total_rooms: 0,
      total_capacity: 0,
    });
    expect(store.rows.university_hostels[0]).toMatchObject({
      tenant_id: TENANT,
    });
    expect(store.rows.audit_logs).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        user_id: ACTOR,
        school_id: SCHOOL,
        action: 'tertiary.hostel.created',
      }),
    ]);
  });

  it('returns the same hostel on a repeated create and refuses a different one under the code', async () => {
    const { store, hostels } = setup();
    const first = await hostels.create(actor, hostel);

    await expect(hostels.create(actor, hostel)).resolves.toEqual(first);
    await expect(
      hostels.create(actor, { ...hostel, hostel_name: 'Acacia Hall' }),
    ).rejects.toThrow(ConflictException);
    expect(store.rows.university_hostels).toHaveLength(1);
  });

  it('refuses a school outside the actor scope, and a group node, writing nothing', async () => {
    const { store, hostels } = setup();
    store.rows.organizations[0].type = 'group';

    await expect(hostels.create(actor, hostel)).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      hostels.create(actor, { ...hostel, organization_id: SIBLING }),
    ).rejects.toThrow(NotFoundException);
    expect(store.rows.university_hostels).toHaveLength(0);
    expect(store.rows.audit_logs).toHaveLength(0);
  });

  it('leaves no hostel when the audit write fails', async () => {
    const { store, hostels } = setup();
    store.failCreateOf = 'audit_logs';

    await expect(hostels.create(actor, hostel)).rejects.toThrow('audit_logs');
    expect(store.rows.university_hostels).toHaveLength(0);
  });

  it('amends the named fields only', async () => {
    const { hostels, hostelId } = await withRoom();

    await expect(
      hostels.amend(actor, hostelId, { location: 'North gate' }),
    ).resolves.toMatchObject({
      hostel_name: 'Baobab Hall',
      location: 'North gate',
      total_capacity: 2,
    });
  });

  it('adds a room once, raising the totals once, and refuses a different room under the number', async () => {
    const { store, rooms, hostelId, roomId } = await withRoom();

    await expect(
      rooms.add(actor, hostelId, { room_number: '101', capacity: 2 }),
    ).resolves.toMatchObject({ id: roomId, is_available: true });
    await expect(
      rooms.add(actor, hostelId, { room_number: '101', capacity: 4 }),
    ).rejects.toThrow(ConflictException);
    expect(store.rows.university_hostels[0]).toMatchObject({
      total_rooms: 1,
      total_capacity: 2,
    });
  });

  it('closes and reopens a room, moving capacity only when the state changes', async () => {
    const { store, rooms, hostelId, roomId } = await withRoom();

    await rooms.close(actor, hostelId, roomId);
    await rooms.close(actor, hostelId, roomId);
    expect(store.rows.university_hostels[0]).toMatchObject({
      total_rooms: 1,
      total_capacity: 0,
    });
    await rooms.reopen(actor, hostelId, roomId);
    await rooms.reopen(actor, hostelId, roomId);
    expect(store.rows.university_hostels[0]).toMatchObject({
      total_capacity: 2,
    });
  });

  it('will not retire a hostel or close a room while an allocation is allocated or checked in', async () => {
    const world = await withRoom();
    const { allocations, residency, hostelId, roomId } = world;
    // FR-019: approved by a second person, so it changes only by proposal.
    await world.approvals.hostel(second, hostelId, seen(world.store, hostelId));
    const held = await allocations.allocate(actor, house(roomId, 1));
    await world.approvals.allocation(second, held.id, 0);
    const changes = new TertiaryHostelChangesService(
      world.store.client as never,
    );
    const retire = await changes.propose(actor, hostelId, { kind: 'retire' });
    const close = await changes.propose(actor, hostelId, {
      kind: 'room_close',
      room_id: roomId,
    });

    const refused = async () => {
      for (const change of [retire, close]) {
        await expect(
          changes.decide(second, change.id, true, change.version),
        ).rejects.toThrow('still has 1 ');
      }
    };
    await refused();
    await residency.checkIn(actor, held.id, { check_in_date: '2026-01-10' });
    await refused();
    await residency.checkOut(actor, held.id, { check_out_date: '2026-03-01' });
    await changes.decide(second, close.id, true, close.version);
    expect(world.store.rows.hostel_rooms[0].is_available).toBe(false);
    // The retire proposal is now outdated: rejected, proposed again, approved.
    await changes.decide(second, retire.id, false);
    const again = await changes.propose(actor, hostelId, { kind: 'retire' });
    await changes.decide(second, again.id, true, again.version);
    expect(world.store.rows.university_hostels[0].is_active).toBe(false);
  });

  it('adds no room to a retired hostel until it is reopened', async () => {
    const { hostels, rooms, hostelId } = await withRoom();
    await hostels.retire(actor, hostelId);
    const next = { room_number: '102', capacity: 1 };

    await expect(rooms.add(actor, hostelId, next)).rejects.toThrow(
      ConflictException,
    );
    await hostels.reopen(actor, hostelId);
    await expect(rooms.add(actor, hostelId, next)).resolves.toMatchObject({
      room_number: '102',
    });
  });

  it.each([
    ['another school', sibling],
    ['another tenant', foreigner],
  ])('answers not found to %s and changes nothing', async (_, stranger) => {
    const { store, hostels, rooms, hostelId, roomId } = await withRoom();
    const before = JSON.stringify(store.rows);

    await expect(
      hostels.amend(stranger, hostelId, { location: 'x' }),
    ).rejects.toThrow(NotFoundException);
    await expect(hostels.retire(stranger, hostelId)).rejects.toThrow(
      NotFoundException,
    );
    await expect(rooms.close(stranger, hostelId, roomId)).rejects.toThrow(
      NotFoundException,
    );
    await expect(rooms.list(stranger, hostelId, {})).rejects.toThrow(
      NotFoundException,
    );
    expect(JSON.stringify(store.rows)).toBe(before);
  });

  it('pages the rooms of one hostel', async () => {
    const { hostels, rooms, hostelId } = await withRoom();
    await rooms.add(actor, hostelId, { room_number: '102', capacity: 1 });

    const first = await rooms.list(actor, hostelId, { limit: 1 });
    const second = await rooms.list(actor, hostelId, {
      limit: 1,
      after: first.meta.nextCursor ?? undefined,
    });

    expect(first.meta).toMatchObject({ total: 2, limit: 1, hasMore: true });
    expect(second.meta.hasMore).toBe(false);
    expect(first.pagination).toBe('LIVE_KEYSET');
    expect(undeclaredResponseKeys(HostelRoomPageDto, first)).toEqual([]);
    const view = await hostels.amend(actor, hostelId, {});
    expect(undeclaredResponseKeys(HostelViewDto, view)).toEqual([]);
    expect(
      [...first.data, ...second.data].map((r) => r.room_number).sort(),
    ).toEqual(['101', '102']);
  });
});

describe('FR-018 the hostel lists are keyset pages with a stated mode', () => {
  it('pages the hostels and the waiting changes', async () => {
    const world = await withRoom();
    await world.hostels.create(actor, {
      ...hostel,
      hostel_code: 'H2',
      hostel_name: 'Cedar Hall',
    });
    await world.approvals.hostel(second, world.hostelId, 1);
    const prisma = asPrisma(world.store.client);
    const reads = new TertiaryHousingReadsService(prisma);
    const changes = new TertiaryHostelChangesService(prisma);
    await changes.propose(actor, world.hostelId, { kind: 'retire' });
    await changes.propose(actor, world.hostelId, {
      kind: 'amend',
      hostel_name: 'Acacia Hall',
    });
    const reading = [
      (after?: string) => reads.hostels(actor, { limit: 1, after }),
      (after?: string) => changes.waiting(actor, { limit: 1, after }),
    ];
    for (const read of reading) {
      const first = await read();
      expect(first).toMatchObject({
        pagination: 'LIVE_KEYSET',
        meta: { total: 2, limit: 1, hasMore: true },
      });
      const next = await read(String(first.meta.nextCursor));
      expect(next.meta.hasMore).toBe(false);
      expect(next.data[0].id).not.toBe(first.data[0].id);
    }
  });
});
