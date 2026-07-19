import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { BulkMarkAttendanceDto } from './bulk-mark-attendance.dto';

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;

const base = {
  classId: uuid(1),
  date: '2026-03-20',
  status: 'present',
};

describe('BulkMarkAttendanceDto', () => {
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

  // R4-14: studentIds.length drives the Prisma `take` and the write fan-out —
  // it must be capped so the array cannot be used as an unbounded query bound.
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
});
