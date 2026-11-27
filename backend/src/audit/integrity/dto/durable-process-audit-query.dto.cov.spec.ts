import { plainToInstance } from 'class-transformer';
import { DurableProcessAuditEventsQueryDto } from './durable-process-audit-query.dto';

describe('DurableProcessAuditEventsQueryDto', () => {
  it('coerces a query-string limit', () => {
    const dto = plainToInstance(DurableProcessAuditEventsQueryDto, {
      limit: '25',
    });
    expect(dto.limit).toBe(25);
  });
});
