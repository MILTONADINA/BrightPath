import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateAttendanceSessionDto } from './attendance-session.dto';

const uuid = (n: number) =>
  `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;

describe('CreateAttendanceSessionDto date bounds', () => {
  const base = { class_section_id: uuid(1) };

  it('accepts a past date within 2 years', async () => {
    const dto = plainToInstance(CreateAttendanceSessionDto, {
      ...base,
      date: '2026-03-20',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  // A session (and the attendance it anchors) must never be created for a day
  // that has not happened yet (@IsReasonableDate).
  it('rejects a future date', async () => {
    const future = new Date();
    future.setFullYear(future.getFullYear() + 1);
    const dto = plainToInstance(CreateAttendanceSessionDto, {
      ...base,
      date: future.toISOString().slice(0, 10),
    });
    const errors = await validate(dto);
    const err = errors.find((e) => e.property === 'date');
    expect(err?.constraints).toHaveProperty('isReasonableDate');
  });
});
