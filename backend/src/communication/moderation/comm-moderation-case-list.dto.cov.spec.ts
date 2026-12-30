import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CommModerationCaseListQueryDto } from './comm-moderation-case-list.dto';

describe('CommModerationCaseListQueryDto', () => {
  it('drops a blank limit and coerces a number', async () => {
    const blank = plainToInstance(CommModerationCaseListQueryDto, {
      limit: '',
    });
    expect(blank.limit).toBeUndefined();
    const dto = plainToInstance(CommModerationCaseListQueryDto, {
      limit: '4',
      after: 'cursor-1',
    });
    expect(dto.limit).toBe(4);
    expect(await validate(dto)).toEqual([]);
  });
});
