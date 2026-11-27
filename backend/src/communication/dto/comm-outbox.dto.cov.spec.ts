import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import * as dtos from './comm-outbox.dto';

describe('comm outbox DTO paging coercion', () => {
  const pagingClasses = [
    dtos.CommOutboxListQueryDto,
    dtos.CommDispatchStateQueryDto,
  ] as unknown as Array<new () => Record<string, unknown>>;

  it('has both paged query DTOs', () => {
    expect(pagingClasses).toHaveLength(2);
  });

  it.each([0, 1])(
    'coerces limit and offset strings to numbers (class %i)',
    (i) => {
      const cls = pagingClasses[i];
      const dto = plainToInstance(cls, {
        organization_id: '11111111-1111-4111-8111-111111111111',
        limit: '20',
        offset: '40',
      });
      expect(dto).toMatchObject({ limit: 20, offset: 40 });
      expect(validateSync(dto as object)).toHaveLength(0);
      const bad = plainToInstance(cls, {
        organization_id: '11111111-1111-4111-8111-111111111111',
        limit: '101',
      });
      expect(validateSync(bad as object).length).toBeGreaterThan(0);
    },
  );
});
