import { BadRequestException } from '@nestjs/common';
import { BoundedQueryTextPipe } from './bounded-query-text.pipe';

describe('FR-019-AC-007: bounded query text', () => {
  const pipe = new BoundedQueryTextPipe();

  it('passes an absent key and a string of at most 300 characters', () => {
    expect(pipe.transform(undefined)).toBeUndefined();
    expect(pipe.transform('published')).toBe('published');
    expect(pipe.transform('a'.repeat(300))).toHaveLength(300);
  });

  it('refuses a repeated key and a longer string', () => {
    expect(() => pipe.transform(['a', 'b'])).toThrow(BadRequestException);
    expect(() => pipe.transform('a'.repeat(301))).toThrow(BadRequestException);
  });
});
