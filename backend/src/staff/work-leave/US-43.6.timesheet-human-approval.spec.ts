import { correctTimesheet, deriveEntries } from './work-leave-timesheet.helper';
import {
  actor,
  fakeDeps,
  ORG,
  STAFF_ID,
  TENANT,
  uuid,
} from './work-leave-fixture.spec-helper';

describe('US-43.6 timesheets are approved by a human, not derived', () => {
  it('derivation marks leave overlap and disputes for review', () => {
    const obs = [
      {
        id: 'a',
        work_date: new Date('2026-03-02'),
        direction: 'IN',
        observed_at: new Date('2026-03-02T07:00:00Z'),
        state: 'ACCEPTED',
        corrects_id: null,
      },
      {
        id: 'b',
        work_date: new Date('2026-03-03'),
        direction: 'IN',
        observed_at: new Date('2026-03-03T07:00:00Z'),
        state: 'DISPUTED',
        corrects_id: null,
      },
    ];
    const entries = deriveEntries(obs, new Map([['2026-03-02', 'leave-1']]));
    expect(entries.map((e) => e.entry_state)).toEqual([
      'LEAVE_OVERLAP',
      'DISPUTED',
    ]);
  });

  it('a correction is a new linked version and the observations are only referenced', async () => {
    const f = fakeDeps({
      ports: { conflicts: { isConflicted: async () => false } },
    });
    f.prisma.timesheets.findFirst.mockImplementation(
      async (a: { where: { intent_id?: string } }) =>
        a.where.intent_id
          ? null
          : {
              id: uuid(10),
              tenant_id: TENANT,
              organization_id: ORG,
              staff_id: STAFF_ID,
              current_version: 2,
            },
    );
    f.prisma.timesheet_versions.findFirst.mockImplementation(
      async (a: { where: { intent_id?: string } }) =>
        a.where.intent_id ? null : { id: uuid(12), version: 2 },
    );
    f.prisma.time_observations.count.mockResolvedValue(1);
    const out = await correctTimesheet(f.deps, actor, uuid(10), {
      intent_id: uuid(4),
      expected_version: 2,
      reason: 'Missed clock-out confirmed',
      entries: [
        { work_date: '2026-03-02', minutes: 450, observation_ids: [uuid(31)] },
      ],
    });
    expect(out).toMatchObject({ version: 3, corrects_version_id: uuid(12) });
    expect(f.prisma.time_observations.updateMany).not.toHaveBeenCalled();
  });
});
