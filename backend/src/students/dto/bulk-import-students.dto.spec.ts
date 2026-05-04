import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BulkImportStudentsDto } from './bulk-import-students.dto';

describe('BulkImportStudentsDto', () => {
  it('accepts an array of student records', async () => {
    const dto = plainToInstance(BulkImportStudentsDto, {
      students: [{ first_name: 'Ada', last_name: 'Lovelace' }],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
    expect(dto.students).toHaveLength(1);
  });

  it('accepts an empty array', async () => {
    const dto = plainToInstance(BulkImportStudentsDto, { students: [] });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects when students is not an array', async () => {
    const dto = plainToInstance(BulkImportStudentsDto, {
      students: 'not-an-array',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isArray');
  });

  it('rejects when students is a number', async () => {
    const dto = plainToInstance(BulkImportStudentsDto, { students: 42 });
    const errors = await validate(dto);
    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isArray');
  });

  it('rejects when students is an object', async () => {
    const dto = plainToInstance(BulkImportStudentsDto, {
      students: { not: 'array' },
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(1);
    expect(errors[0].constraints).toHaveProperty('isArray');
  });

  it('plain instantiation does not throw', () => {
    expect(() => new BulkImportStudentsDto()).not.toThrow();
  });
});
