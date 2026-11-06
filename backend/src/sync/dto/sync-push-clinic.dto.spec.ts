import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SyncPushClinicVisitDto } from './sync-push-clinic.dto';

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
    expect(await visitDateErrors('2026-06-10')).toBeUndefined();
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
