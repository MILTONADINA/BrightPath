import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { MessageVersionsQueryDto } from './conversation-message-versions.dto';

describe('message versions query', () => {
  it('coerces limit and before_version', () => {
    const dto = plainToInstance(MessageVersionsQueryDto, {
      limit: '20',
      before_version: '4',
    });
    expect(dto.limit).toBe(20);
    expect(dto.before_version).toBe(4);
    expect(validateSync(dto)).toHaveLength(0);
  });
});
