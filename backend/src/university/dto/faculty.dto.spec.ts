import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateFacultyDto } from './faculty.dto';

describe('CreateFacultyDto', () => {
  it('validates without created_at (L117 arm=1)', async () => {
    const dto = plainToInstance(CreateFacultyDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'created_at');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without updated_at (L120 arm=1)', async () => {
    const dto = plainToInstance(CreateFacultyDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'updated_at');
    expect(propErrors).toHaveLength(0);
  });

});
