import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TenantIsolationAuditSearchQueryDto } from './tenant-isolation-audit-search.dto';

describe('TenantIsolationAuditSearchQueryDto', () => {
  it('coerces a query-string limit', async () => {
    const dto = plainToInstance(TenantIsolationAuditSearchQueryDto, {
      limit: '10',
    });
    expect(dto.limit).toBe(10);
    expect(await validate(dto)).toEqual([]);
  });
});
