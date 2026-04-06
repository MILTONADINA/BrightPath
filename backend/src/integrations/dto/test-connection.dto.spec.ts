import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { TestConnectionDto } from './test-connection.dto';

describe('TestConnectionDto', () => {
  it('validates with credentials provided (L12 arm=0)', async () => {
    const dto = plainToInstance(TestConnectionDto, { credentials: { key: 'value' }, name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'credentials');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without credentials (L12 arm=1)', async () => {
    const dto = plainToInstance(TestConnectionDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'credentials');
    expect(propErrors).toHaveLength(0);
  });

});
