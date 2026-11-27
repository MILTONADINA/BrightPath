import { recordCardObservation } from './work-leave-capture.helper';
import {
  actor,
  fakeDeps,
  STAFF_ID,
  uuid,
} from './work-leave-fixture.spec-helper';

const read = {
  intent_id: uuid(1),
  staff_id: STAFF_ID,
  direction: 'IN' as const,
  work_date: '2026-03-02',
  card_ref: 'CARD-77',
  read_id: 'read-000001',
  device_time: '2026-03-02T07:40:00Z',
};
const enabled = {
  id: uuid(3),
  enabled: true,
  impact_assessment_id: null,
  accessible_alternative_id: null,
};

describe('FR-007 a card event binds only the current card assignment', () => {
  it('a card reassigned to another employee cannot clock this one', async () => {
    const f = fakeDeps({
      ports: { card: { currentHolder: async () => uuid(99) } },
    });
    f.prisma.capture_capabilities.findFirst.mockResolvedValue(enabled);
    await expect(
      recordCardObservation(f.deps, actor, read),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.UNTRUSTED' });
    expect(f.prisma.time_observations.create).not.toHaveBeenCalled();
  });

  it('an unknown or duplicated card (no current holder) is untrusted', async () => {
    const f = fakeDeps();
    f.prisma.capture_capabilities.findFirst.mockResolvedValue(enabled);
    await expect(
      recordCardObservation(f.deps, actor, read),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPTURE.UNTRUSTED' });
  });

  it('card presence is an observation only: no timesheet or payroll write', async () => {
    const f = fakeDeps({
      ports: { card: { currentHolder: async () => STAFF_ID } },
    });
    f.prisma.capture_capabilities.findFirst.mockResolvedValue(enabled);
    const out = await recordCardObservation(f.deps, actor, read);
    expect(out.record_kind).toBe('OBSERVED');
    expect(f.prisma.timesheets.create).not.toHaveBeenCalled();
    expect(f.prisma.payroll_time_inputs.create).not.toHaveBeenCalled();
  });
});
