import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { SaveCredentialsDto } from './save-credentials.dto';

describe('SaveCredentialsDto', () => {
  it('validates with credentials provided (L15 arm=0)', async () => {
    const dto = plainToInstance(SaveCredentialsDto, { credentials: { key: 'value' }, name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'credentials');
    expect(propErrors).toHaveLength(0);
  });

  it('validates without credentials (L15 arm=1)', async () => {
    const dto = plainToInstance(SaveCredentialsDto, { name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'credentials');
    expect(propErrors).toHaveLength(0);
  });

});
