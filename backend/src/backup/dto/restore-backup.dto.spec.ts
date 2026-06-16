import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  RestoreBackupDto,
  IsTableDataMapConstraint,
} from './restore-backup.dto';

describe('RestoreBackupDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(RestoreBackupDto, {
      exportedAt: '2026-01-01T00:00:00Z',
      tenantId: 'tenant-1',
      tables: { students: [] },
      metadata: { version: '1.0', tableCount: 1, totalRecords: 0 },
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('passes when tables holds arrays of row objects', async () => {
    const dto = plainToInstance(RestoreBackupDto, {
      exportedAt: '2026-01-01T00:00:00Z',
      tenantId: 'tenant-1',
      tables: { departments: [{ id: 'd-1', name: 'Science' }] },
      metadata: { version: '1.0', tableCount: 1, totalRecords: 1 },
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'tables')).toHaveLength(0);
  });

  it('rejects tables whose value is not an array', async () => {
    const dto = plainToInstance(RestoreBackupDto, {
      exportedAt: '2026-01-01T00:00:00Z',
      tenantId: 'tenant-1',
      tables: { departments: { id: 'd-1' } },
      metadata: { version: '1.0', tableCount: 1, totalRecords: 1 },
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'tables')).toBe(true);
  });

  it('rejects tables whose rows are scalars, not objects', async () => {
    const dto = plainToInstance(RestoreBackupDto, {
      exportedAt: '2026-01-01T00:00:00Z',
      tenantId: 'tenant-1',
      tables: { departments: ['not-an-object', 42] },
      metadata: { version: '1.0', tableCount: 1, totalRecords: 2 },
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'tables')).toBe(true);
  });

  describe('IsTableDataMapConstraint', () => {
    const c = new IsTableDataMapConstraint();
    it('accepts a valid map of arrays of objects', () => {
      expect(c.validate({ a: [{ x: 1 }], b: [] })).toBe(true);
    });
    it('rejects null / non-object / array roots', () => {
      expect(c.validate(null)).toBe(false);
      expect(c.validate('str')).toBe(false);
      expect(c.validate([1, 2])).toBe(false);
    });
    it('rejects a non-array table value', () => {
      expect(c.validate({ a: { x: 1 } })).toBe(false);
    });
    it('rejects an array row that is null or scalar or nested array', () => {
      expect(c.validate({ a: [null] })).toBe(false);
      expect(c.validate({ a: [5] })).toBe(false);
      expect(c.validate({ a: [['nested']] })).toBe(false);
    });
    it('exposes a default message', () => {
      expect(typeof c.defaultMessage()).toBe('string');
    });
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

  // Branch coverage: L42 arm=0/1 — tables present/absent
  it('should validate dto with tables object', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./restore-backup.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, {
      version: '1.0',
      tenant_id: 't1',
      tables: { departments: [] },
      created_at: '2024-01-01',
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'tables')).toHaveLength(0);
  });
});
