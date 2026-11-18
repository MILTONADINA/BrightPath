import { validate } from 'class-validator';
import { ProviderDataExchangeImportRecordDto } from './provider-data-exchange-import.dto';

describe('ProviderDataExchangeImportRecordDto', () => {
  it('accepts a verified identifier record', async () => {
    const dto = Object.assign(new ProviderDataExchangeImportRecordDto(), {
      match_basis: 'verified_identifier',
      external_id: 'ext-1',
      record_date: '2026-03-14',
      values: { score: 1 },
    });
    expect(await validate(dto)).toEqual([]);
  });
});
