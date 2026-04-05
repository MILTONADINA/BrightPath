import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { RestoreBackupDto } from './restore-backup.dto';

describe('RestoreBackupDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(RestoreBackupDto, {
      exportedAt: '2026-01-01T00:00:00Z', tenantId: 'tenant-1',
      tables: { students: [] }, metadata: { version: '1.0', tableCount: 1, totalRecords: 0 },
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
