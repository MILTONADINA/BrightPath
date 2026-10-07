import {
  CanonicalJsonError,
  canonicalJson,
  parseCanonicalJsonBytes,
} from './canonical-json';

/** INV-AUTHZ-032: one meaning per signed document (ADR-007 §2/§4). */
describe('canonical JSON (INV-AUTHZ-032)', () => {
  it('sorts keys recursively and drops insignificant whitespace', () => {
    expect(canonicalJson({ b: [3, { y: true, x: null }], a: 'é', c: -1 })).toBe(
      '{"a":"é","b":[3,{"x":null,"y":true}],"c":-1}',
    );
  });

  it.each([
    ['a fraction', 1.5],
    ['NaN', Number.NaN],
    ['infinity', Number.POSITIVE_INFINITY],
    ['an unsafe integer', 2 ** 53],
    ['undefined', undefined],
    ['a function', () => 1],
    ['a bigint', BigInt(1)],
    ['a nested symbol', { a: Symbol('x') }],
  ])('refuses %s', (_label, value) => {
    expect(() => canonicalJson(value)).toThrow(CanonicalJsonError);
  });

  it('accepts exactly canonical bytes', () => {
    const bytes = Buffer.from('{"a":1,"b":[true,"x"]}', 'utf8');
    expect(parseCanonicalJsonBytes(bytes)).toEqual({
      ok: true,
      value: { a: 1, b: [true, 'x'] },
    });
  });

  it.each([
    ['whitespace', '{"a": 1}'],
    ['unsorted keys', '{"b":1,"a":2}'],
    ['a duplicate key', '{"a":1,"a":2}'],
    ['a fraction', '{"a":1.0}'],
    ['an escaped spelling', '{"a":"\\u0061"}'],
    ['a byte-order mark', '﻿{"a":1}'],
    ['invalid JSON', '{"a":'],
  ])('rejects bytes with %s', (_label, text) => {
    expect(parseCanonicalJsonBytes(Buffer.from(text, 'utf8'))).toEqual({
      ok: false,
    });
  });

  it('rejects invalid UTF-8', () => {
    expect(
      parseCanonicalJsonBytes(Buffer.from([0x7b, 0x22, 0xff, 0x22, 0x7d])),
    ).toEqual({ ok: false });
  });
});
