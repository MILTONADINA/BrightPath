import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { SaveApiKeysDto } from './save-api-keys.dto';

describe('SaveApiKeysDto', () => {
  it('should pass with valid keys', async () => {
    const dto = plainToInstance(SaveApiKeysDto, {
      keys: [{ name: 'mpesa', key: 'abc123', enabled: true }],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
