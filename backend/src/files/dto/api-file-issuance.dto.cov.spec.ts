import { plainToInstance } from 'class-transformer';
import { FileCategory } from './upload-url.dto';
import { FileIssuanceReserveDto } from './api-file-issuance.dto';

describe('FileIssuanceReserveDto size transform', () => {
  it('coerces size_bytes from a decimal string', () => {
    const dto = plainToInstance(FileIssuanceReserveDto, {
      organization_id: '11111111-1111-4111-8111-111111111111',
      category: FileCategory.DOCUMENT,
      file_name: 'note.pdf',
      mime_type: 'application/pdf',
      size_bytes: '12',
      intent_id: '22222222-2222-4222-8222-222222222222',
    });
    expect(dto.size_bytes).toBe(12);
  });
});
