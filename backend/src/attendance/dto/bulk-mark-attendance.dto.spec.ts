import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { BulkMarkAttendanceDto } from './bulk-mark-attendance.dto';
import {
  pinClock,
  restoreClock,
} from '../../common/testing/fixed-clock.spec-helper';

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;

// IsReasonableDate reads the real clock: pin it and derive the valid date from it.
const NOW = new Date('2026-03-21T12:00:00Z');

const base = {
  classId: uuid(1),
  date: new Date(NOW.getTime() - 86_400_000).toISOString().slice(0, 10),
  status: 'present',
};

describe('BulkMarkAttendanceDto', () => {
  beforeEach(() => pinClock(NOW));
  afterEach(restoreClock);

  it('accepts a small studentIds array', async () => {
    const dto = plainToInstance(BulkMarkAttendanceDto, {
      ...base,
      studentIds: [uuid(2), uuid(3)],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects an empty studentIds array (@ArrayMinSize)', async () => {
    const dto = plainToInstance(BulkMarkAttendanceDto, {
      ...base,
      studentIds: [],
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'studentIds');
    expect(err?.constraints).toHaveProperty('arrayMinSize');
  });

  // R4-14: studentIds bounds the enrollment candidate set and write fan-out;
  // the request array itself must remain bounded.
  it('rejects more than 100 studentIds (@ArrayMaxSize)', async () => {
    const dto = plainToInstance(BulkMarkAttendanceDto, {
      ...base,
      studentIds: Array.from({ length: 101 }, (_, i) => uuid(i + 10)),
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'studentIds');
    expect(err?.constraints).toHaveProperty('arrayMaxSize');
  });

  it('accepts exactly 100 studentIds', async () => {
    const dto = plainToInstance(BulkMarkAttendanceDto, {
      ...base,
      studentIds: Array.from({ length: 100 }, (_, i) => uuid(i + 10)),
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  // A future date must not persist a roster of attendance nor fan out guardian
  // absence notifications for a day that has not happened (@IsReasonableDate).
  it('rejects a future date', async () => {
    const future = new Date();
    future.setFullYear(future.getFullYear() + 1);
    const dto = plainToInstance(BulkMarkAttendanceDto, {
      ...base,
      date: future.toISOString().slice(0, 10),
      studentIds: [uuid(2)],
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'date');
    expect(err?.constraints).toHaveProperty('isReasonableDate');
  });

  /**
   * R113-37: the upper bound used to be UTC-today, so the tenant-local today
   * the Flutter client deliberately computes (tenant_clock.dart formats the
   * school day in the tenant's IANA zone — a `@db.Date` school day must never
   * come from the phone's zone) was a 400 between tenant-local midnight and UTC
   * midnight. A 400 is not a connectivity error, so attendance_save_service.dart
   * never reached its offline enqueue and the marks were DROPPED.
   *
   * The DTO cannot know the tenant zone, so it now admits one whole day past
   * UTC-today — enough for every real UTC offset — and the exact tenant-calendar
   * bound is enforced in attendance-tenant-day.helper.ts on the write path.
   */
  describe('tenant-local today (R113-37)', () => {
    // 2026-03-20 22:00 UTC: it is already 2026-03-21 in Nairobi (UTC+3).
    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date('2026-03-20T22:00:00Z'));
    });
    afterEach(() => jest.useRealTimers());

    const dateErrors = async (date: string) => {
      const errors = await validate(
        plainToInstance(BulkMarkAttendanceDto, {
          ...base,
          date,
          studentIds: [uuid(2)],
        }),
      );
      return errors.find((e) => e.property === 'date');
    };

    it("accepts the UTC+3 tenant's local today when UTC is still yesterday", async () => {
      expect(await dateErrors('2026-03-21')).toBeUndefined();
    });

    it('still accepts UTC-today itself', async () => {
      expect(await dateErrors('2026-03-20')).toBeUndefined();
    });

    it('still rejects two days past UTC-today (no real offset reaches it)', async () => {
      expect((await dateErrors('2026-03-22'))?.constraints).toHaveProperty(
        'isReasonableDate',
      );
    });

    it('still rejects a day older than 2 years', async () => {
      expect((await dateErrors('2024-03-19'))?.constraints).toHaveProperty(
        'isReasonableDate',
      );
    });
  });
});
