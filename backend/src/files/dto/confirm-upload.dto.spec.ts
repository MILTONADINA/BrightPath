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
});
