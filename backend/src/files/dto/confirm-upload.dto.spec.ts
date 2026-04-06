import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ConfirmUploadDto } from './confirm-upload.dto';

describe('ConfirmUploadDto', () => {
  it('validates with category provided (L32 arm=0)', async () => {
    const dto = plainToInstance(ConfirmUploadDto, { category: 'avatar', name: 'test', tenant_id: 't1', fileId: 'f1', storagePath: '/files/f1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'category');
    expect(propErrors).toHaveLength(0);
  });

});
