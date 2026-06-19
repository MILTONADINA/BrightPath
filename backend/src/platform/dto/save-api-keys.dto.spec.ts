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

  it('should pass with the persisted entity shape (GET -> PUT round-trip)', async () => {
    const dto = plainToInstance(SaveApiKeysDto, {
      keys: [
        {
          id: '11111111-1111-1111-1111-111111111111',
          name: 'mpesa',
          key_prefix: 'bp_pub_abc',
          permissions: ['read', 'write'],
          last_used_at: '2026-06-19T00:00:00.000Z',
          created_at: '2026-06-01T00:00:00.000Z',
          expires_at: null,
          is_active: true,
          usage_count: 42,
        },
      ],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when name is missing', async () => {
    const dto = plainToInstance(SaveApiKeysDto, {
      keys: [{ key_prefix: 'bp_pub_abc', is_active: true }],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});
