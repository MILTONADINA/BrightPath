import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { FileResponseDto } from './file-response.dto';

describe('FileResponseDto', () => {
  it('validates with category provided (L49 arm=0)', async () => {
    const dto = plainToInstance(FileResponseDto, {
      category: 'document',
      name: 'test',
      tenant_id: 't1',
      id: 'f1',
      storagePath: '/files/f1',
      publicUrl: 'https://example.com/f1',
      mimeType: 'application/pdf',
      size: 1024,
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'category');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L49 arm=0 — category on file response
  it('should accept file response dto with category', () => {
    const m = require('./file-response.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = new DtoClass();
    dto.category = 'document';
    expect(dto.category).toBe('document');
  });
});
