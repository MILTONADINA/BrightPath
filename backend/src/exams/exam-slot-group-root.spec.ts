import { NotFoundException } from '@nestjs/common';
import { CreateExamSlotDto } from './dto/exam-timetable-slots.dto';
import { EXAM_TIMETABLE_SLOT_ROLES } from './exam-timetable-slot-roles';
import {
  buildWorld,
  principal,
  SCHOOL_A,
  SCHOOL_T2,
  T1,
  tenantAdmin,
} from './exams-cross-school.world.spec-helper';

// SEC-031 / INV-TENANCY-009 / ADR-006 decision 2: the group is not a school.
const GROUP_ID = '00000000-0000-4000-8000-000000000099';
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000098';
const createDto = () =>
  Object.assign(new CreateExamSlotDto(), {
    term_id: 'term-1',
    course_id: 'course-1',
    exam_date: '2026-06-02',
    start_time: '09:00',
    end_time: '11:00',
    venue: 'Group-root regression',
  });

it('SEC-031: an explicitly named group root is not an operational exam school', async () => {
  const world = await buildWorld();
  const groupId = GROUP_ID;
  world.double.tables.organizations.push({
    id: groupId,
    tenant_id: T1,
    type: 'group',
  });
  const request = tenantAdmin();
  request.query = { organization_id: groupId };
  const body = Object.assign(new CreateExamSlotDto(), {
    term_id: 'term-1',
    course_id: 'course-1',
    exam_date: '2026-06-02',
    start_time: '09:00',
    end_time: '11:00',
    venue: 'Independent probe',
  });
  const result = await world.slots.createSlot(body, request).then(
    () => 'created',
    () => 'refused',
  );
  const groupSlots = world.double.tables.exam_timetable_slots.filter(
    (row) => row.organization_id === groupId,
  );
  console.log(
    `GROUP_SLOT_PROBE result=${result} group_root_slots=${groupSlots.length} writes=${world.double.writes.join(',')}`,
  );
  expect(result).toBe('refused');
  expect(groupSlots).toHaveLength(0);
});

describe.each([false, true])('SEC-031 tenantWide=%s', (tenantWide) => {
  it.each(EXAM_TIMETABLE_SLOT_ROLES)(
    '%s refuses a named group exactly like a missing or foreign school, without writes',
    async (role) => {
      const world = await buildWorld();
      world.double.tables.organizations.push({
        id: GROUP_ID,
        tenant_id: T1,
        type: 'group',
      });
      const before = structuredClone(world.double.tables.exam_timetable_slots);
      for (const id of [GROUP_ID, UNKNOWN_ID, SCHOOL_T2]) {
        // Even a grant covering the group cannot make it an operational school.
        const request = principal(T1, { tenantWide, organizationIds: [id] }, [
          role,
        ]);
        request.query = { organization_id: id };
        await expect(
          world.slots.createSlot(createDto(), request),
        ).rejects.toMatchObject({
          message: 'School not found',
          response: {
            statusCode: 404,
            message: 'School not found',
            error: 'Not Found',
          },
        });
      }
      expect(world.double.tables.exam_timetable_slots).toEqual(before);
      expect(world.double.writes).toEqual([]);
    },
  );

  it('still creates a slot under an explicitly named in-scope school leaf', async () => {
    const world = await buildWorld();
    const request = principal(T1, {
      tenantWide,
      organizationIds: [SCHOOL_A],
    });
    request.query = { organization_id: SCHOOL_A };
    await expect(
      world.slots.createSlot(createDto(), request),
    ).resolves.toMatchObject({
      tenant_id: T1,
      organization_id: SCHOOL_A,
    });
    expect(world.double.writes).toEqual(['exam_timetable_slots.create']);
  });
});

it('also refuses a group resolved from a single scoped grant without a named school', async () => {
  const world = await buildWorld();
  world.double.tables.organizations.push({
    id: GROUP_ID,
    tenant_id: T1,
    type: 'group',
  });
  const request = principal(T1, {
    tenantWide: false,
    organizationIds: [GROUP_ID],
  });
  await expect(world.slots.createSlot(createDto(), request)).rejects.toThrow(
    new NotFoundException('School not found'),
  );
  expect(world.double.writes).toEqual([]);
});
