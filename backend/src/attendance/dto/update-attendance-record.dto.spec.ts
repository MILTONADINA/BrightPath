import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UpdateAttendanceRecordDto } from './update-attendance-record.dto';

describe('UpdateAttendanceRecordDto date bounds', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-08-15T12:00:00Z'));
  });

  afterEach(() => jest.useRealTimers());

  it.each(['2026-08-16', '2024-08-14'])(
    'rejects an illegitimate correction date %s',
    async (date) => {
      const errors = await validate(
        plainToInstance(UpdateAttendanceRecordDto, { date }),
      );
      expect(
        errors.find((error) => error.property === 'date')?.constraints,
      ).toEqual(
        expect.objectContaining({ isReasonableDate: expect.any(String) }),
      );
    },
  );

  it.each(['2026-08-15', '2024-08-15'])(
    'preserves a legitimate correction date %s',
    async (date) => {
      expect(
        await validate(plainToInstance(UpdateAttendanceRecordDto, { date })),
      ).toHaveLength(0);
    },
  );

  it('preserves status-only corrections with no date', async () => {
    expect(
      await validate(
        plainToInstance(UpdateAttendanceRecordDto, { status: 'approved' }),
      ),
    ).toHaveLength(0);
  });
});
