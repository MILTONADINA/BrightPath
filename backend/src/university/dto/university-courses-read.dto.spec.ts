import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CourseOfferingsQueryDto,
  CourseRegistrationsQueryDto,
} from './university-courses-read.dto';

describe('CourseOfferingsQueryDto', () => {
  it('passes with no params (all optional)', async () => {
    const dto = plainToInstance(CourseOfferingsQueryDto, {});
    expect(await validate(dto)).toHaveLength(0);
  });

  it('coerces a numeric-string semester via the @Type(Number) factory', async () => {
    const dto = plainToInstance(CourseOfferingsQueryDto, {
      academicYearId: '11111111-1111-4111-8111-111111111111',
      semester: '2',
    });
    expect(dto.semester).toBe(2);
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a semester above the max', async () => {
    const dto = plainToInstance(CourseOfferingsQueryDto, { semester: '4' });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'semester')).toBe(true);
  });

  it('rejects a non-uuid academicYearId', async () => {
    const dto = plainToInstance(CourseOfferingsQueryDto, {
      academicYearId: 'nope',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'academicYearId')).toBe(true);
  });
});

describe('CourseRegistrationsQueryDto', () => {
  it('passes with valid uuids', async () => {
    const dto = plainToInstance(CourseRegistrationsQueryDto, {
      studentId: '11111111-1111-4111-8111-111111111111',
      enrollmentId: '22222222-2222-4222-8222-222222222222',
    });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects a non-uuid enrollmentId', async () => {
    const dto = plainToInstance(CourseRegistrationsQueryDto, {
      enrollmentId: 'bad',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'enrollmentId')).toBe(true);
  });
});
