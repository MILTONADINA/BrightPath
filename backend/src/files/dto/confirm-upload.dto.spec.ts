import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ConfirmUploadDto } from './confirm-upload.dto';

describe('ConfirmUploadDto', () => {
  it('validates with category provided (L32 arm=0)', async () => {
    const dto = plainToInstance(ConfirmUploadDto, {
      category: 'avatar',
      name: 'test',
      tenant_id: 't1',
      fileId: 'f1',
      storagePath: '/files/f1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'category');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L32 arm=0 — category provided
  it('should accept dto with category', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./confirm-upload.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, {
      file_path: 'path',
      category: 'document',
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'category')).toHaveLength(0);
  });

  it('runs the @Type(() => Number) transform on a string sizeBytes (line 83)', async () => {
    const dto = plainToInstance(ConfirmUploadDto, {
      path: 'tenant-1/avatar/2026/abc.jpg',
      category: 'avatar',
      sizeBytes: '102400', // string → transformed to number by @Type
    });
    expect(typeof dto.sizeBytes).toBe('number');
    expect(dto.sizeBytes).toBe(102400);
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'sizeBytes')).toHaveLength(0);
  });

  it('rejects a negative sizeBytes (Min(0) boundary)', async () => {
    const dto = plainToInstance(ConfirmUploadDto, {
      path: 'tenant-1/avatar/2026/abc.jpg',
      category: 'avatar',
      sizeBytes: -5,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'sizeBytes')).toBe(true);
  });

  it('accepts optional entityType/entityId/fileName/mimeType when provided', async () => {
    const dto = plainToInstance(ConfirmUploadDto, {
      // Feature 26 FR-012: the server-issued reservation id is required.
      intentId: 'b7c1e9a2-3f4d-4e5f-8a6b-7c8d9e0f1a2b',
      path: 'tenant-1/document/2026/abc.pdf',
      category: 'document',
      entityType: 'student',
      entityId: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
      fileName: 'transcript.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 2048,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects a confirmation without the server-issued reservation id', async () => {
    const dto = plainToInstance(ConfirmUploadDto, {
      path: 'tenant-1/document/2026/abc.pdf',
      category: 'document',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toEqual(['intentId']);
  });

  // SEC (R74): path-traversal allow-list on `path`.
  it('accepts a normal nested storage path', async () => {
    const dto = plainToInstance(ConfirmUploadDto, {
      path: 'tenantA/sub/file.pdf',
      category: 'document',
    });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'path')).toHaveLength(0);
  });

  it('rejects a path-traversal escape (tenantA/../tenantB/x)', async () => {
    const dto = plainToInstance(ConfirmUploadDto, {
      path: 'tenantA/../tenantB/secret.pdf',
      category: 'document',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'path')).toBe(true);
  });

  it('rejects a leading-slash absolute path', async () => {
    const dto = plainToInstance(ConfirmUploadDto, {
      path: '/etc/passwd',
      category: 'document',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'path')).toBe(true);
  });

  it('rejects a backslash path', async () => {
    const dto = plainToInstance(ConfirmUploadDto, {
      path: 'tenantA\\..\\tenantB\\x.pdf',
      category: 'document',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'path')).toBe(true);
  });
});
