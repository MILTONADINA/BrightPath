import { PayloadTooLargeException } from '@nestjs/common';
import { assertWithinReadBound, boundedTake } from './bounded-read.helper';

describe('bounded-read.helper', () => {
  it('asks the database for one row past the bound so overflow is detectable', () => {
    expect(boundedTake(100)).toBe(101);
  });

  it('returns a set at exactly the bound unchanged', () => {
    const rows = [1, 2, 3];
    expect(assertWithinReadBound(rows, 3, 'Rows')).toBe(rows);
  });

  it('refuses a set one row past the bound instead of truncating it', () => {
    expect(() => assertWithinReadBound([1, 2, 3, 4], 3, 'Rows')).toThrow(
      new PayloadTooLargeException(
        'Rows exceeded the 3-row read bound; narrow the request',
      ),
    );
  });
});
