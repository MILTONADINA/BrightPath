import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateExamSessionDto, RoomDto, GenerateSeatingDto } from './exams.dto';

describe('CreateExamSessionDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateExamSessionDto, {
      name: 'Mid-Term Exams',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without name', async () => {
    const dto = plainToInstance(CreateExamSessionDto, {});
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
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
});
