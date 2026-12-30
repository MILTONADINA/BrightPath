import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { RecordBoundariesMessagePageQueryDto } from './record-boundaries-messages-query.dto';

describe('record boundary message page query', () => {
  it('coerces limit', () => {
    const dto = plainToInstance(RecordBoundariesMessagePageQueryDto, {
      limit: '25',
    });
    expect(dto.limit).toBe(25);
  });
});
