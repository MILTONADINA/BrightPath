import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { SaveMaintenanceConfigDto } from './save-maintenance-config.dto';

describe('SaveMaintenanceConfigDto', () => {
  it('should pass with only enabled', async () => {
    const dto = plainToInstance(SaveMaintenanceConfigDto, { enabled: false });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should pass with the full portal payload (scheduling + IP allowlist)', async () => {
    const dto = plainToInstance(SaveMaintenanceConfigDto, {
      enabled: true,
      message: 'down',
      scheduled_start: '2026-01-01T00:00:00.000Z',
      scheduled_end: '2026-01-01T02:00:00.000Z',
      allowed_ips: ['192.168.1.1', '10.0.0.1'],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail when enabled is missing', async () => {
    const dto = plainToInstance(SaveMaintenanceConfigDto, { message: 'down' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should fail when allowed_ips contains a non-string', async () => {
    const dto = plainToInstance(SaveMaintenanceConfigDto, {
      enabled: true,
      allowed_ips: [123],
    });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});
