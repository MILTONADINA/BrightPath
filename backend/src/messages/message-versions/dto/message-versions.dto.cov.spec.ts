import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { DurableProcessMessageHistoryQueryDto } from './message-versions.dto';

describe('durable message history query', () => {
  it('coerces before_version and limit', () => {
    const dto = plainToInstance(DurableProcessMessageHistoryQueryDto, {
      before_version: '3',
      limit: '10',
    });
    expect(dto.before_version).toBe(3);
    expect(dto.limit).toBe(10);
    expect(validateSync(dto)).toHaveLength(0);
  });
});
