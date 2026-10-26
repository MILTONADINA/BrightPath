import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ConfirmUploadDto } from './confirm-upload.dto';

describe('ConfirmUploadDto', () => {
  it('validates with category provided (L32 arm=0)', async () => {
    const dto = plainToInstance(ConfirmUploadDto, {
      category: 'avatar',
      // INV-STORAGE-005: a confirmation names exactly one identifier.
      reservationId: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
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
      path: 'tenant-1/document/2026/abc.pdf',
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

  // INV-STORAGE-005: exactly one identifier — opaque reservation id preferred.
  describe('reservationId xor path', () => {
    it('accepts a v4 reservationId alone', async () => {
      const dto = plainToInstance(ConfirmUploadDto, {
        reservationId: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
        category: 'chat_attachment',
      });
      expect(await validate(dto)).toHaveLength(0);
    });

    it('rejects a malformed reservationId', async () => {
      const dto = plainToInstance(ConfirmUploadDto, {
        reservationId: 'not-a-uuid',
        category: 'chat_attachment',
      });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'reservationId')).toBe(true);
    });

    it('rejects both identifiers together', async () => {
      const dto = plainToInstance(ConfirmUploadDto, {
        reservationId: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
        path: 'tenant-1/avatar/2026/abc.jpg',
        category: 'avatar',
      });
      const errors = await validate(dto);
      expect(
        errors.some((e) =>
          Object.keys(e.constraints ?? {}).includes(
            'exactlyOneUploadIdentifier',
          ),
        ),
      ).toBe(true);
      // The failure points at the identifier, never at an unrelated field.
      expect(
        errors
          .filter((e) => 'exactlyOneUploadIdentifier' in (e.constraints ?? {}))
          .map((e) => e.property),
      ).toEqual(['reservationId']);
    });

    it('rejects neither identifier', async () => {
      const dto = plainToInstance(ConfirmUploadDto, { category: 'avatar' });
      const errors = await validate(dto);
      expect(errors.some((e) => e.property === 'reservationId')).toBe(true);
      expect(errors.some((e) => e.property === 'path')).toBe(true);
    });
  });
});
