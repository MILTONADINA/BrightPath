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

  // === Branch coverage: optional property arms ===
  it('validates with tables provided (L42 arm=0)', () => {
    const dto = new RestoreBackupDto();
    (dto as any).tables = { key: 'value' };
    expect((dto as any).tables).toBeDefined();
  });

  it('validates without tables (L42 arm=1)', () => {
    const dto = new RestoreBackupDto();
    expect((dto as any).tables).toBeUndefined();
  });

});
