import {
  contentGuard,
  isCount,
  isFlag,
  isText,
  isTextList,
  nullable,
  oneOf,
  storedContent,
} from './governed.content';

interface Sample {
  kind: 'A' | 'B';
  name: string;
  count: number | null;
  on: boolean;
  refs: string[];
}

const isSample = contentGuard<Sample>({
  kind: oneOf('A', 'B'),
  name: isText,
  count: nullable(isCount),
  on: isFlag,
  refs: isTextList,
});

const good = { kind: 'A', name: 'n', count: null, on: true, refs: ['r'] };

describe('governed stored content', () => {
  it('returns content that has its shape', () => {
    expect(storedContent(good, isSample)).toBe(good);
    expect(storedContent({ ...good, count: 2 }, isSample).count).toBe(2);
  });

  it.each<[string, unknown]>([
    ['not a record', null],
    ['an array', []],
    ['another kind', { ...good, kind: 'C' }],
    ['a missing field', { kind: 'A' }],
    ['a text count', { ...good, count: '2' }],
    ['a text flag', { ...good, on: 'yes' }],
    ['a mixed list', { ...good, refs: ['r', 1] }],
  ])('refuses %s', (_name, content) => {
    expect(() => storedContent(content, isSample)).toThrow(
      'GOVERNED_CONTENT_INVALID',
    );
  });
});
