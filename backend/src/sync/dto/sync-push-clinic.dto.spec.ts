import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SyncPushClinicVisitDto } from './sync-push-clinic.dto';

// Relative to now, never a fixed year (the window is the last 2 years).
const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

// clinic_visits.visit_date is @db.Date. parseVisitDate (sync-clinic.runner.ts)
// builds `${value}T00:00:00Z`, so an ISO instant became an Invalid Date and a
// 500 at Prisma. Only a calendar day may pass validation.
const visitDateErrors = async (visit_date: unknown) => {
  const errors = await validate(
    plainToInstance(SyncPushClinicVisitDto, { visit_date }),
  );
  return errors.find((error) => error.property === 'visit_date');
};

describe('SyncPushClinicVisitDto.visit_date (clinic_visits @db.Date)', () => {
  it('accepts a calendar day', async () => {
    expect(await visitDateErrors(yesterday)).toBeUndefined();
  });

  it('rejects a day older than the 2-year sanity window', async () => {
    const threeYearsAgo = new Date();
    threeYearsAgo.setUTCFullYear(threeYearsAgo.getUTCFullYear() - 3);
    expect(
      (await visitDateErrors(threeYearsAgo.toISOString().slice(0, 10)))
        ?.constraints,
    ).toHaveProperty('isReasonableDate');
  });

  it.each(['2026-06-10T08:00:00Z', '2026-06-10T23:00:00-05:00', '2026-02-30'])(
    'rejects %s',
    async (visit_date) => {
      expect((await visitDateErrors(visit_date))?.constraints).toHaveProperty(
        'isCalendarDate',
      );
    },
  );
});
