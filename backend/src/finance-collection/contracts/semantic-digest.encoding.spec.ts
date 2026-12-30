import { Prisma } from '@prisma/client';
import {
  SemanticDigestInputError,
  canonicalFields,
  canonicalSemanticDigest,
} from './semantic-digest.helper';

const digest = (fields: Record<string, unknown>) =>
  canonicalSemanticDigest('op.test', fields);

describe('canonical semantic digest encoding', () => {
  it('is independent of key order at every level and treats nested undefined as absent', () => {
    expect(digest({ a: 1, b: { y: 2, x: 1 } })).toBe(
      digest({ b: { x: 1, y: 2, z: undefined }, a: 1 }),
    );
  });

  it('treats a top-level undefined as null but distinguishes it from a changed value', () => {
    expect(digest({ a: undefined })).toBe(digest({ a: null }));
    expect(digest({ a: 'x' })).not.toBe(digest({ a: 'y' }));
  });

  it('binds the operation id', () => {
    expect(canonicalSemanticDigest('op.a', { a: 1 })).not.toBe(
      canonicalSemanticDigest('op.b', { a: 1 }),
    );
  });

  it('encodes -0 as 0, bigint, boolean and nested undefined deterministically', () => {
    expect(canonicalFields({ n: -0 })).toEqual([['n', 0]]);
    expect(canonicalFields({ n: { v: BigInt(5) } })).toEqual([
      ['n', [['v', { $bigint: '5' }]]],
    ]);
    expect(canonicalFields({ n: [true, undefined] })).toEqual([
      ['n', { $array: [true, null] }],
    ]);
  });

  it('tags arrays so they cannot collide with objects', () => {
    expect(digest({ a: [1, 2] })).not.toBe(digest({ a: { 0: 1, 1: 2 } }));
    expect(digest({ a: [1, 2] })).not.toBe(digest({ a: [2, 1] }));
  });

  it('encodes dates by their ISO instant and decimals by their string value', () => {
    expect(
      canonicalFields({ d: new Date('2026-01-02T03:04:05.000Z') }),
    ).toEqual([['d', { $date: '2026-01-02T03:04:05.000Z' }]]);
    expect(canonicalFields({ m: new Prisma.Decimal('10.50') })).toEqual([
      ['m', '10.5'],
    ]);
    expect(
      canonicalFields({ nested: { m: new Prisma.Decimal('1.25') } }),
    ).toEqual([['nested', [['m', '1.25']]]]);
  });

  it.each([
    ['non-finite number', { a: { n: Infinity } }],
    ['NaN', { a: { n: NaN } }],
    ['function', { a: { f: () => 1 } }],
    ['symbol', { a: { s: Symbol('x') } }],
    ['invalid date', { a: { d: new Date('nope') } }],
    [
      'non-finite decimal',
      {
        a: {
          d: { toString: () => 'x', toFixed: () => 'x', isFinite: () => false },
        },
      },
    ],
  ])('refuses %s', (_name, fields) => {
    expect(() => digest(fields)).toThrow(SemanticDigestInputError);
  });

  it('refuses a cyclic value but allows the same object twice in sibling positions', () => {
    const cyc: Record<string, unknown> = {};
    cyc.self = cyc;
    expect(() => digest({ a: cyc })).toThrow(/cyclic/);
    const shared = { v: 1 };
    expect(() => digest({ a: [shared, shared] })).not.toThrow();
  });

  it('refuses a missing operation id', () => {
    expect(() => canonicalSemanticDigest('', {})).toThrow(
      /operation id is required/,
    );
  });

  it('error message names the reason', () => {
    expect(() => digest({ a: { n: Infinity } })).toThrow(
      'Semantic digest refused: non-finite number',
    );
  });
});
