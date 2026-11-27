import { generateKeyPairSync, sign } from 'crypto';
import {
  closedShapeFindings,
  deploymentTargetFindings,
  ed25519PublicKey,
  hasDuplicateJsonKeys,
  isDigest,
  isIdentifier,
  isPlainObject,
  isStringArray,
  sameTarget,
  signingPayload,
  verifyEd25519,
} from './release-authority-canonical.helper';

describe('release-authority canonical predicates', () => {
  it('classifies plain objects, identifiers, digests and string arrays', () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject(null)).toBe(false);
    expect(isIdentifier('abc-1')).toBe(true);
    expect(isIdentifier(5)).toBe(false);
    expect(isIdentifier('bad id!')).toBe(false);
    expect(isDigest(`sha256:${'a'.repeat(64)}`)).toBe(true);
    expect(isDigest('sha256:short')).toBe(false);
    expect(isDigest(1)).toBe(false);
    expect(isStringArray(['a', 'b'])).toBe(true);
    expect(isStringArray(['a', 1])).toBe(false);
    expect(isStringArray('a')).toBe(false);
  });

  it('reports closed-shape findings for missing and unknown fields', () => {
    expect(closedShapeFindings(null, ['a'], 'w')).toEqual(['w:NOT_AN_OBJECT']);
    expect(closedShapeFindings({ b: 1 }, ['a'], 'w')).toEqual([
      'w:MISSING_FIELD:a',
      'w:UNKNOWN_FIELD:b',
    ]);
    expect(closedShapeFindings({ a: 1 }, ['a'], 'w')).toEqual([]);
  });

  it('validates deployment targets by kind', () => {
    expect(deploymentTargetFindings('x', 't')).toEqual(['t:NOT_AN_OBJECT']);
    expect(deploymentTargetFindings({ kind: 'OTHER' }, 't')).toEqual([
      't:UNKNOWN_TARGET_KIND',
    ]);
    expect(
      deploymentTargetFindings(
        { kind: 'VERCEL', project_id: 'p1', environment: 'production' },
        't',
      ),
    ).toEqual([]);
    expect(
      deploymentTargetFindings(
        { kind: 'SELF_HOSTED', instance_id: 'bad id', environment: 'e' },
        't',
      ),
    ).toEqual(['t:BAD_IDENTIFIER:instance_id']);
  });

  it('compares targets by canonical content, not key order', () => {
    const a = { kind: 'VERCEL', project_id: 'p', environment: 'e' } as never;
    const b = { environment: 'e', project_id: 'p', kind: 'VERCEL' } as never;
    const c = { kind: 'VERCEL', project_id: 'q', environment: 'e' } as never;
    expect(sameTarget(a, b)).toBe(true);
    expect(sameTarget(a, c)).toBe(false);
  });
});

describe('release-authority ed25519 helpers', () => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  const der = publicKey
    .export({ format: 'der', type: 'spki' })
    .toString('base64');

  it('parses only ed25519 SPKI public keys', () => {
    expect(ed25519PublicKey(der)?.asymmetricKeyType).toBe('ed25519');
    expect(ed25519PublicKey('')).toBeNull();
    expect(ed25519PublicKey(7)).toBeNull();
    expect(ed25519PublicKey('bm90IGEga2V5')).toBeNull();
    const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 })
      .publicKey.export({ format: 'der', type: 'spki' })
      .toString('base64');
    expect(ed25519PublicKey(rsa)).toBeNull();
  });

  it('verifies a signature over the domain-separated payload only', () => {
    const payload = signingPayload('schema.v1', { b: 1, a: 2 });
    expect(payload.toString('utf8')).toBe('schema.v1\n{"a":2,"b":1}');
    const sig = sign(null, payload, privateKey).toString('base64');
    const key = ed25519PublicKey(der)!;
    expect(verifyEd25519(key, payload, sig)).toBe(true);
    expect(
      verifyEd25519(key, signingPayload('other', { a: 2, b: 1 }), sig),
    ).toBe(false);
    expect(verifyEd25519(key, payload, 42)).toBe(false);
    expect(verifyEd25519({} as never, payload, sig)).toBe(false);
  });
});

describe('hasDuplicateJsonKeys', () => {
  it('detects repeated keys at any depth but not repeated values', () => {
    expect(hasDuplicateJsonKeys('{"a":1,"a":2}')).toBe(true);
    expect(hasDuplicateJsonKeys('{"x":{"a":1,"a":2}}')).toBe(true);
    expect(hasDuplicateJsonKeys('{"a":1,"b":{"a":1}}')).toBe(false);
    expect(hasDuplicateJsonKeys('{"a":"a","b":"a"}')).toBe(false);
    expect(hasDuplicateJsonKeys('[{"a":1},{"a":2}]')).toBe(false);
    expect(hasDuplicateJsonKeys('{"a\\"":1,"a\\"":2}')).toBe(true);
    // An unparseable key is treated as hostile.
    expect(hasDuplicateJsonKeys('{"\\x":1}')).toBe(true);
  });
});
