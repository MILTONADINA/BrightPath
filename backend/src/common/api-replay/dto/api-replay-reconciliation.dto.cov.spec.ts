import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { ApiReplayIndeterminateListQueryDto } from './api-replay-reconciliation.dto';

describe('api replay reconciliation dto', () => {
  it('coerces the limit query into a number', () => {
    const dto = plainToInstance(ApiReplayIndeterminateListQueryDto, {
      limit: '25',
    });
    expect(dto.limit).toBe(25);
  });
});
