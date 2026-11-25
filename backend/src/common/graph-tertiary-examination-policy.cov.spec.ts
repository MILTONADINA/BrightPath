import {
  examSchemaScopeSafe,
  registrationWindowState,
  restrictionAllowed,
  seatReservationAllowed,
  timetableConsistent,
} from './graph-tertiary-examination-policy-helper';

describe('tertiary examination policy coverage gaps', () => {
  it('reports a relation that lacks tenant scope and leaf-school scope separately', () => {
    const r = examSchemaScopeSafe([
      {
        relation: 'exam_a',
        columns: ['organization_id', 'v'],
        references: [],
        uniques: [],
        versionColumn: 'v',
      },
      {
        relation: 'exam_b',
        columns: ['tenant_id', 'v'],
        references: [],
        uniques: [],
        versionColumn: 'v',
      },
    ]);
    expect(r.safe).toBe(false);
    expect(r.violations.map((v) => [v.relation, v.kind])).toEqual([
      ['exam_a', 'MISSING_TENANT_SCOPE'],
      ['exam_b', 'MISSING_LEAF_SCHOOL_SCOPE'],
    ]);
  });

  it('refuses registration for a published period that has no window instants', () => {
    const window = {
      status: 'published',
      window_opens_at: null,
      window_closes_at: null,
      window_start_inclusive: true,
      window_end_inclusive: true,
    } as never;
    expect(
      registrationWindowState(window, new Date(), 'Africa/Nairobi'),
    ).toEqual({
      state: 'no_window',
      allowed: false,
    });
  });

  it('denies a timetable entry that has no canonical schedule instants', () => {
    const entry = {
      course_offering_id: 'o1',
      school_timezone: 'Africa/Nairobi',
      calendar_id: 'cal',
      start_instant: null,
      end_instant: null,
    } as never;
    const offering = {
      id: 'o1',
      in_period_scope: true,
      current_timezone: 'Africa/Nairobi',
    } as never;
    expect(timetableConsistent(entry, offering)).toMatchObject({
      allowed: false,
      reason: 'NO_CANONICAL_SCHEDULE',
    });
  });

  it('refuses a seat when the slot is already at capacity despite a free in-range number', () => {
    const existing = [
      {
        timetable_id: 't',
        registration_id: 'r1',
        seat_number: 1,
        intent_id: 'i1',
      },
      {
        timetable_id: 't',
        registration_id: 'r2',
        seat_number: 9,
        intent_id: 'i2',
      },
    ];
    const v = seatReservationAllowed(
      {
        timetable_id: 't',
        registration_id: 'r3',
        seat_number: 2,
        intent_id: 'i3',
        capacity: 2,
      },
      existing,
    );
    expect(v).toMatchObject({
      allowed: false,
      reason: 'OVER_CAPACITY',
      replay: false,
    });
  });

  it('allows a policy that declares no restriction', () => {
    expect(
      restrictionAllowed({ rule_refs: [], restriction: null }),
    ).toMatchObject({
      allowed: true,
      reason: 'NO_RESTRICTION',
      appeal_path: null,
    });
  });
});
