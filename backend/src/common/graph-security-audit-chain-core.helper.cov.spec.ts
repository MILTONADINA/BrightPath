import {
  canonicalJson,
  changesDigest,
} from './graph-security-audit-chain-core.helper';

describe('audit chain canonical json', () => {
  it('digests a null change set as an empty object and keeps array order', () => {
    expect(canonicalJson([1, { b: 1, a: 2 }])).toBe('[1,{"a":2,"b":1}]');
    expect(changesDigest('fact-1', null)).toHaveLength(64);
    expect(changesDigest('fact-1', undefined)).toBe(
      changesDigest('fact-1', {}),
    );
  });
});
