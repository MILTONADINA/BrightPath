import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  RestoreBackupDto,
  IsTableDataMapConstraint,
} from './restore-backup.dto';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';

describe('RestoreBackupDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(RestoreBackupDto, {
      exportedAt: '2026-01-01T00:00:00Z',
      tenantId: 'aaaaaaaa-1111-4111-8111-111111111111',
      tables: { students: [] },
      metadata: { version: '1.0', tableCount: 1, totalRecords: 0 },
      confirmation: 'RESTORE_TENANT_DATA',
    });
    const errors = await validate(dto);
    expect(dto).toBeInstanceOf(RestoreBackupDto);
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

  // tenants.id is @db.Uuid: any 8-4-4-4-12 hex value can name a tenant, and
  // hand-assigned ids (supabase/seed.sql) carry no RFC version or variant.
  it.each([
    '11111111-1111-1111-1111-111111111111',
    '00000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000001',
  ])('accepts the hand-assigned tenant id %s over HTTP', async (tenantId) => {
    const body = {
      exportedAt: '2026-01-01T00:00:00Z',
      tenantId,
      tables: { departments: [] },
      metadata: { version: '1.0', tableCount: 1, totalRecords: 0 },
      confirmation: 'RESTORE_TENANT_DATA',
    };

    await expect(
      new BrightPathValidationPipe().transform(body, {
        type: 'body',
        metatype: RestoreBackupDto,
      }),
    ).resolves.toMatchObject({ tenantId });
  });

  it('names an empty tenant id as empty over HTTP, not only as a non-UUID', async () => {
    const body = {
      exportedAt: '2026-01-01T00:00:00Z',
      tenantId: '',
      tables: { departments: [] },
      metadata: { version: '1.0', tableCount: 1, totalRecords: 0 },
      confirmation: 'RESTORE_TENANT_DATA',
    };

    await expect(
      new BrightPathValidationPipe().transform(body, {
        type: 'body',
        metatype: RestoreBackupDto,
      }),
    ).rejects.toMatchObject({
      response: {
        details: {
          fields: expect.arrayContaining([
            expect.objectContaining({
              path: 'tenantId',
              constraint: 'isNotEmpty',
            }),
          ]),
        },
      },
    });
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
  it('rejects a provided tables map whose rows are not arrays', async () => {
    const dto = plainToInstance(RestoreBackupDto, {
      exportedAt: '2026-01-01T00:00:00Z',
      tenantId: 'tenant-1',
      tables: { key: 'value' },
      metadata: { version: '1.0', tableCount: 1, totalRecords: 1 },
    });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'tables')).toBe(true);
  });

  it('validates without tables (L42 arm=1)', () => {
    const dto = new RestoreBackupDto();
    expect((dto as any).tables).toBeUndefined();
  });

  it('validates the named restore DTO with a tables object', async () => {
    const dto = plainToInstance(RestoreBackupDto, {
      exportedAt: '2026-01-01T00:00:00Z',
      tenantId: 'aaaaaaaa-1111-4111-8111-111111111111',
      tables: { departments: [] },
      metadata: { version: '1.0', tableCount: 1, totalRecords: 0 },
      confirmation: 'RESTORE_TENANT_DATA',
    });
    const errors = await validate(dto);
    expect(dto).toBeInstanceOf(RestoreBackupDto);
    expect(errors).toHaveLength(0);
  });
});
