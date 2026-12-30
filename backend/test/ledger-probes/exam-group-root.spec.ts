import { CreateExamSlotDto } from '../../src/exams/dto/exam-timetable-slots.dto';
import {
  buildWorld,
  T1,
  tenantAdmin,
} from '../../src/exams/exams-cross-school.world.spec-helper';

// OPEN ledger probe: ADR-006 decision 2 forbids operational data at a group root.
// Deliberately separate from module suites: this storage task does not repair exams.
it('ledger: an explicitly named group root is not an operational exam school', async () => {
  const world = await buildWorld();
  const groupId = '00000000-0000-4000-8000-000000000099';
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
