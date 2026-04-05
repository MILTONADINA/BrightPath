import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateExamSessionDto, RoomDto } from './exams.dto';

describe('CreateExamSessionDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateExamSessionDto, { name: 'Mid-Term Exams' });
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
    const dto = plainToInstance(RoomDto, { name: 'Hall A', capacity: 40, rows: 8, columns: 5 });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
