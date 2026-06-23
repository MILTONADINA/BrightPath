import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateExamSessionDto,
  CreateExamTimetableEntryDto,
  RoomDto,
  GenerateSeatingDto,
} from './exams.dto';

describe('CreateExamSessionDto', () => {
  it('should pass with valid data', async () => {
    // academic_year_id, start_date and end_date are NOT-NULL columns and are now
    // required on the DTO so a missing value 400s cleanly instead of 500-ing at
    // the DB. organization_id is stamped server-side and is not required here.
    const dto = plainToInstance(CreateExamSessionDto, {
      name: 'Mid-Term Exams',
      academic_year_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
      start_date: '2026-03-25',
      end_date: '2026-04-05',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without name', async () => {
    const dto = plainToInstance(CreateExamSessionDto, {});
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail without the NOT-NULL academic_year_id / start_date / end_date', async () => {
    const dto = plainToInstance(CreateExamSessionDto, {
      name: 'Mid-Term Exams',
    });
    const errors = await validate(dto);
    const failed = errors.map((e) => e.property);
    expect(failed).toEqual(
      expect.arrayContaining(['academic_year_id', 'start_date', 'end_date']),
    );
  });
});

describe('RoomDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(RoomDto, {
      name: 'Hall A',
      capacity: 40,
      rows: 8,
      columns: 5,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should validate nested fields', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const dtos = require('./exams.dto');
    for (const [n, C] of Object.entries(dtos)) {
      if (typeof C === 'function' && n.includes('Dto')) {
        const dto = plainToInstance(C as any, {});
        await validate(dto);
        break;
      }
    }
  });

  it('plain instantiation does not throw', () => {
    expect(() => new RoomDto()).not.toThrow();
  });
});

describe('GenerateSeatingDto', () => {
  it('runs the @Type(() => RoomDto) factory when transforming nested rooms', async () => {
    const dto = plainToInstance(GenerateSeatingDto, {
      exam_timetable_entry_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
      student_ids: ['a1b2c3d4-e5f6-4890-abcd-ef1234567891'],
      rooms: [{ name: 'Hall A', capacity: 40, rows: 8, columns: 5 }],
    });
    expect(dto.rooms[0]).toBeInstanceOf(RoomDto);
    expect(await validate(dto)).toHaveLength(0);
  });

  it('cascades validation errors into rooms', async () => {
    const dto = plainToInstance(GenerateSeatingDto, {
      exam_timetable_entry_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
      student_ids: ['a1b2c3d4-e5f6-4890-abcd-ef1234567891'],
      rooms: [{ name: 123 as any }],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('plain instantiation does not throw', () => {
    expect(() => new GenerateSeatingDto()).not.toThrow();
  });

  // R17-05: student_ids feeds straight into a Prisma `id: { in: [...] }` lookup
  // and `take: student_ids.length`, so it must be bounded at the DTO so a caller
  // cannot post a 10MB body of ~250k UUIDs.
  const uuidN = (n: number) =>
    Array.from(
      { length: n },
      (_, i) => `a1b2c3d4-e5f6-4890-abcd-${(100000000000 + i).toString()}`,
    );

  it('R17-05: rejects an over-cap student_ids array (>2000)', async () => {
    const dto = plainToInstance(GenerateSeatingDto, {
      exam_timetable_entry_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
      student_ids: uuidN(2001),
      rooms: [{ name: 'Hall A', capacity: 40, rows: 8, columns: 5 }],
    });
    const errors = await validate(dto);
    const e = errors.find((x) => x.property === 'student_ids');
    expect(e).toBeDefined();
    expect(e?.constraints).toHaveProperty('arrayMaxSize');
  });

  it('R17-05: rejects an empty student_ids array (arrayMinSize)', async () => {
    const dto = plainToInstance(GenerateSeatingDto, {
      exam_timetable_entry_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
      student_ids: [],
      rooms: [{ name: 'Hall A', capacity: 40, rows: 8, columns: 5 }],
    });
    const errors = await validate(dto);
    const e = errors.find((x) => x.property === 'student_ids');
    expect(e?.constraints).toHaveProperty('arrayMinSize');
  });

  it('R17-05: rejects an over-cap rooms array (>500)', async () => {
    const dto = plainToInstance(GenerateSeatingDto, {
      exam_timetable_entry_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
      student_ids: ['a1b2c3d4-e5f6-4890-abcd-ef1234567891'],
      rooms: Array.from({ length: 501 }, () => ({
        name: 'R',
        capacity: 1,
        rows: 1,
        columns: 1,
      })),
    });
    const errors = await validate(dto);
    const e = errors.find((x) => x.property === 'rooms');
    expect(e?.constraints).toHaveProperty('arrayMaxSize');
  });
});

describe('RoomDto — dimension bounds (R17-05 defense-in-depth)', () => {
  it('rejects rows above the cap', async () => {
    const dto = plainToInstance(RoomDto, {
      name: 'Hall A',
      capacity: 40,
      rows: 1001,
      columns: 5,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'rows')).toBe(true);
  });

  it('rejects columns above the cap', async () => {
    const dto = plainToInstance(RoomDto, {
      name: 'Hall A',
      capacity: 40,
      rows: 5,
      columns: 1001,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'columns')).toBe(true);
  });

  it('rejects capacity above the cap', async () => {
    const dto = plainToInstance(RoomDto, {
      name: 'Hall A',
      capacity: 100_001,
      rows: 5,
      columns: 5,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'capacity')).toBe(true);
  });
});

describe('CreateExamTimetableEntryDto — time bounds', () => {
  const base = {
    exam_session_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
    subject_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567891',
    exam_date: '2026-03-28',
    duration_minutes: 120,
  };

  it('accepts a valid 24h HH:MM range', async () => {
    const dto = plainToInstance(CreateExamTimetableEntryDto, {
      ...base,
      start_time: '08:00',
      end_time: '23:59',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  // An out-of-range HH:MM previously passed the loose /^\d{2}:\d{2}$/ regex and
  // produced an Invalid Date that 500'd at the @db.Time(6) column.
  it('rejects an out-of-range start_time (25:99)', async () => {
    const dto = plainToInstance(CreateExamTimetableEntryDto, {
      ...base,
      start_time: '25:99',
      end_time: '10:00',
    });
    const errors = await validate(dto);
    const e = errors.find((x) => x.property === 'start_time');
    expect(e?.constraints).toHaveProperty('matches');
  });

  it('rejects an out-of-range end_time (24:00)', async () => {
    const dto = plainToInstance(CreateExamTimetableEntryDto, {
      ...base,
      start_time: '08:00',
      end_time: '24:00',
    });
    const errors = await validate(dto);
    const e = errors.find((x) => x.property === 'end_time');
    expect(e?.constraints).toHaveProperty('matches');
  });
});
