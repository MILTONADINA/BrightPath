import { SanitizePipe } from './sanitize.pipe';
import { ArgumentMetadata } from '@nestjs/common';

describe('SanitizePipe', () => {
  const pipe = new SanitizePipe();

  const makeBodyMetadata = (): ArgumentMetadata => ({
    type: 'body',
    metatype: undefined,
    data: '',
    objects: false,
  });

  const makeQueryMetadata = (): ArgumentMetadata => ({
    type: 'query',
    metatype: undefined,
    data: '',
    objects: false,
  });

  it('sanitizes string values containing <script> tags', () => {
    const value = { message: '<script>alert("xss")</script>Hello' };
    const result = pipe.transform(value, makeBodyMetadata());
    expect(result).toHaveProperty('message');
    expect(typeof result.message).toBe('string');
    expect(result.message).not.toContain('<script>');
  });

  it('recursively sanitizes nested objects with XSS in string values', () => {
    const value = {
      outer: { inner: '<img onerror=alert(1) src=x>', safe: 42 },
    };
    const result = pipe.transform(value, makeBodyMetadata());
    expect((result as any).outer.inner).not.toContain('<img');
    expect((result as any).outer.safe).toBe(42);
  });

  it('sanitizes array values containing strings with XSS', () => {
    const value = { tags: ['<b>safe</b>', '<script>bad</script>', 'ok'] };
    const result = pipe.transform(value, makeBodyMetadata());
    expect(Array.isArray((result as any).tags)).toBe(true);
    const tags = result.tags as string[];
    expect(tags[0]).toContain('<b>'); // allowed tag
    expect(tags[1]).not.toContain('<script>');
    expect(tags[2]).toBe('ok');
  });

  it('does not mutate non-body metadata (query, headers pass through unchanged)', () => {
    const value = { q: '<script>alert(1)</script>' };
    const result = pipe.transform(value, makeQueryMetadata());
    expect(result).toEqual(value);
  });
});
