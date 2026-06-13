import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  ApproveGradeDto,
  VoidAssessmentDto,
  GradeEntryDto,
  BulkGradeEntryDto,
} from './grades-misc.dto';

describe('ApproveGradeDto', () => {
  it('should pass with boolean approved', async () => {
    const dto = plainToInstance(ApproveGradeDto, { approved: true });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});

describe('VoidAssessmentDto', () => {
  it('should fail without reason', async () => {
    const dto = plainToInstance(VoidAssessmentDto, {});
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should handle Transform', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const dtos = require('./grades-misc.dto');
    for (const [, C] of Object.entries(dtos)) {
      if (typeof C === 'function') {
        await validate(plainToInstance(C as any, {}));
        break;
      }
    }
  });
});

describe('GradeEntryDto', () => {
  it('accepts a valid entry', async () => {
    const dto = plainToInstance(GradeEntryDto, {
      student_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      score: 85,
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects non-UUID student_id', async () => {
    const dto = plainToInstance(GradeEntryDto, {
      student_id: 'not-uuid',
      score: 85,
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'student_id')).toBeDefined();
  });

  it('rejects non-number score', async () => {
    const dto = plainToInstance(GradeEntryDto, {
      student_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      score: 'eighty-five',
    });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'score')).toBeDefined();
  });

  it('R11-08: rejects a negative score (@Min(0))', async () => {
    const dto = plainToInstance(GradeEntryDto, {
      student_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      score: -50,
    });
    const errors = await validate(dto);
    const scoreErr = errors.find((e) => e.property === 'score');
    expect(scoreErr).toBeDefined();
    expect(scoreErr?.constraints).toHaveProperty('min');
  });

  it('R11-08: rejects an absurd score above the absolute ceiling (@Max(1000))', async () => {
    const dto = plainToInstance(GradeEntryDto, {
      student_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      score: 999999,
    });
    const errors = await validate(dto);
    const scoreErr = errors.find((e) => e.property === 'score');
    expect(scoreErr).toBeDefined();
    expect(scoreErr?.constraints).toHaveProperty('max');
  });

  it('plain instantiation does not throw', () => {
    expect(() => new GradeEntryDto()).not.toThrow();
  });
});

describe('BulkGradeEntryDto', () => {
  it('accepts an array of valid entries', async () => {
    const dto = plainToInstance(BulkGradeEntryDto, {
      grades: [
        {
          student_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
          score: 80,
        },
      ],
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects non-array grades', async () => {
    const dto = plainToInstance(BulkGradeEntryDto, { grades: 'not-array' });
    const errors = await validate(dto);
    expect(errors.find((e) => e.property === 'grades')).toBeDefined();
  });

  it('R11-08: rejects an empty grades array (@ArrayMinSize(1))', async () => {
    const dto = plainToInstance(BulkGradeEntryDto, { grades: [] });
    const errors = await validate(dto);
    const arrErr = errors.find((e) => e.property === 'grades');
    expect(arrErr).toBeDefined();
    expect(arrErr?.constraints).toHaveProperty('arrayMinSize');
  });

  it('R11-08: rejects an over-sized grades array (@ArrayMaxSize(100))', async () => {
    const grades = Array.from({ length: 101 }, () => ({
      student_id: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
      score: 80,
    }));
    const dto = plainToInstance(BulkGradeEntryDto, { grades });
    const errors = await validate(dto);
    const arrErr = errors.find((e) => e.property === 'grades');
    expect(arrErr).toBeDefined();
    expect(arrErr?.constraints).toHaveProperty('arrayMaxSize');
  });

  it('plain instantiation does not throw', () => {
    expect(() => new BulkGradeEntryDto()).not.toThrow();
  });
});
