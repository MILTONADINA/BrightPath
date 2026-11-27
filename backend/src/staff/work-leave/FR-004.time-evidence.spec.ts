import { readDays } from './work-leave-time.helper';
import {
  actor,
  fakeDeps,
  STAFF_ID,
  uuid,
} from './work-leave-fixture.spec-helper';

describe('FR-004 missing capture is unresolved time evidence, never absence', () => {
  function withSchedule() {
    const f = fakeDeps();
    f.prisma.work_schedule_versions.findMany.mockResolvedValue([
      { id: uuid(5), effective_from: new Date('2026-03-01') },
    ]);
    // 2026-03-02 is a Monday (ISO 1).
    f.prisma.scheduled_shifts.findMany.mockResolvedValue([
      { schedule_version_id: uuid(5), day_of_week: 1 },
    ]);
    return f;
  }

  it('a scheduled day without an accepted observation is TIME_EVIDENCE_UNRESOLVED', async () => {
    const f = withSchedule();
    const out = await readDays(f.deps, actor, {
      staff_id: STAFF_ID,
      from: '2026-03-02',
      to: '2026-03-03',
    });
    expect(out.days.map((d) => d.state)).toEqual([
      'TIME_EVIDENCE_UNRESOLVED',
      'NOT_SCHEDULED',
    ]);
    expect(JSON.stringify(out)).not.toMatch(/ABSENT/i);
  });

  it('keeps scheduled, observed and leave distinct', async () => {
    const f = withSchedule();
    f.prisma.leave_requests.findMany.mockResolvedValue([
      { start_date: new Date('2026-03-09'), end_date: new Date('2026-03-09') },
    ]);
    f.prisma.time_observations.findMany.mockResolvedValue([
      {
        id: uuid(7),
        staff_id: STAFF_ID,
        source: 'MANUAL',
        direction: 'IN',
        observed_at: new Date('2026-03-02T07:40:00Z'),
        work_date: new Date('2026-03-02'),
        uncertainty_seconds: 600,
        state: 'ACCEPTED',
        corrects_id: null,
        entered_by: uuid(8),
        entry_reason: 'paper register',
        device_skew_ms: null,
        created_at: new Date(),
      },
    ]);
    const out = await readDays(f.deps, actor, {
      staff_id: STAFF_ID,
      from: '2026-03-02',
      to: '2026-03-09',
    });
    expect(out.days[0].state).toBe('OBSERVED');
    expect(out.days[7].state).toBe('LEAVE');
  });

  it('bounds the range to 31 days', async () => {
    const f = withSchedule();
    await expect(
      readDays(f.deps, actor, {
        staff_id: STAFF_ID,
        from: '2026-01-01',
        to: '2026-03-01',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
  });
});
