import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UniversityPageQueryDto } from './university-page.dto';

describe('UniversityPageQueryDto', () => {
  it('rejects a page larger than the 100-row contract', async () => {
    const errors = await validate(
      plainToInstance(UniversityPageQueryDto, { limit: '101' }),
    );
    expect(errors.length).toBeGreaterThan(0);
  });

  it('preserves the maximum valid page size', async () => {
    const dto = plainToInstance(UniversityPageQueryDto, { limit: '100' });
    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(100);
  });
});
