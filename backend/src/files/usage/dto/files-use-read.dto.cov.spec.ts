import { plainToInstance } from 'class-transformer';
import { DurableProcessReadFileQueryDto } from './files-use-read.dto';

describe('DurableProcessReadFileQueryDto', () => {
  it('coerces a chunk index from a query string', () => {
    const dto = plainToInstance(DurableProcessReadFileQueryDto, {
      variant: 'original',
      chunk: '2',
    });
    expect(dto.chunk).toBe(2);
  });
});
