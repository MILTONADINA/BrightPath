import { PrismaTertiaryAttendanceSources } from './tertiary-attendance-prisma-sources.helper';
import {
  database,
  instant,
  scope,
} from './tertiary-attendance-prisma-components.spec-helper';

describe('Exact attendance source readers (unbound)', () => {
  it('returns null for missing source and forwards scope without a fallback', async () => {
    const db = database();
    const query = jest.spyOn(db, '$queryRaw').mockResolvedValue([]);
    const store = new PrismaTertiaryAttendanceSources(db);
    expect(
      await store.offeringFacts(scope, 'offering-1', 'period-1'),
    ).toBeNull();
    expect(
      await store.currentTimetableVersion(scope, 'offering-1', 'period-1'),
    ).toBeNull();
    expect(query).toHaveBeenLastCalledWith(
      expect.objectContaining({
        values: [
          scope.tenantId,
          scope.organizationId,
          'offering-1',
          'period-1',
        ],
      }),
    );
    const sql = query.mock.calls[0][0];
    expect(sql).toEqual(
      expect.objectContaining({
        strings: expect.arrayContaining([
          expect.stringContaining('ORDER BY s.version DESC LIMIT 1'),
        ]),
      }),
    );
  });

  it('projects canonical instants and exact calendar identity from one snapshot', async () => {
    const db = database();
    jest.spyOn(db, '$queryRaw').mockResolvedValue([
      {
        starts_at: instant,
        ends_at: new Date('2027-03-01T00:00:00.000Z'),
        timezone: 'Africa/Nairobi',
        calendar_id: 'calendar-1',
        version_no: 7,
      },
    ]);
    const store = new PrismaTertiaryAttendanceSources(db);
    expect(await store.offeringFacts(scope, 'offering-1', 'period-1')).toEqual({
      offeringId: 'offering-1',
      periodId: 'period-1',
      periodStartIso: instant.toISOString(),
      periodEndIso: '2027-03-01T00:00:00.000Z',
      timezone: 'Africa/Nairobi',
      calendarVersion: 'calendar-1',
      timetableVersion: 7,
    });
    expect(
      await store.currentTimetableVersion(scope, 'offering-1', 'period-1'),
    ).toBe(7);
  });
});
