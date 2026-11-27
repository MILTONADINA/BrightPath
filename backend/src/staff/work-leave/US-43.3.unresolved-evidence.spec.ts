import { readDays, recordManualObservation } from './work-leave-time.helper';
import {
  actor,
  fakeDeps,
  STAFF_ID,
  uuid,
} from './work-leave-fixture.spec-helper';

describe('US-43.3 missing time evidence is not absence or misconduct', () => {
  it('a failed capture leaves the day unresolved and a manual entry remains available', async () => {
    const f = fakeDeps();
    f.prisma.work_schedule_versions.findMany.mockResolvedValue([
      { id: uuid(5), effective_from: new Date('2026-03-01') },
    ]);
    f.prisma.scheduled_shifts.findMany.mockResolvedValue([
      { schedule_version_id: uuid(5), day_of_week: 1 },
    ]);
    const before = await readDays(f.deps, actor, {
      staff_id: STAFF_ID,
      from: '2026-03-02',
      to: '2026-03-02',
    });
    expect(before.days[0].state).toBe('TIME_EVIDENCE_UNRESOLVED');
    const manual = await recordManualObservation(f.deps, actor, {
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      direction: 'IN',
      work_date: '2026-03-02',
      observed_at: '2026-03-02T07:50:00Z',
      uncertainty_seconds: 1800,
      entry_reason: 'Device failed; supervisor confirmation',
    });
    expect(manual.uncertainty_seconds).toBe(1800);
  });

  it('a disputed observation is shown as DISPUTED, not absence', async () => {
    const f = fakeDeps();
    f.prisma.time_observations.findMany.mockResolvedValue([
      {
        id: uuid(7),
        staff_id: STAFF_ID,
        source: 'CARD',
        direction: 'IN',
        observed_at: new Date('2026-03-02T07:40:00Z'),
        work_date: new Date('2026-03-02'),
        uncertainty_seconds: 0,
        state: 'DISPUTED',
        corrects_id: null,
        entered_by: uuid(8),
        entry_reason: null,
        device_skew_ms: 1200,
        created_at: new Date(),
      },
    ]);
    const out = await readDays(f.deps, actor, {
      staff_id: STAFF_ID,
      from: '2026-03-02',
      to: '2026-03-02',
    });
    expect(out.days[0].state).toBe('DISPUTED');
  });
});
