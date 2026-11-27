import { plainToInstance } from 'class-transformer';
import { FileIssuanceDocumentListQueryDto } from './issued-document.dto';

describe('FileIssuanceDocumentListQueryDto', () => {
  it('coerces limit from a query string', () => {
    const dto = plainToInstance(FileIssuanceDocumentListQueryDto, {
      organization_id: '11111111-1111-4111-8111-111111111111',
      limit: '25',
    });
    expect(dto.limit).toBe(25);
  });
});
