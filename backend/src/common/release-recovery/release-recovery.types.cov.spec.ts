import {
  isWellFormedArtifact,
  isWellFormedEnvelope,
  parseInstant,
  runSignatureVerifier,
} from './release-recovery.types';

describe('release-recovery types coverage gaps', () => {
  it('parses only real ISO instants', () => {
    expect(parseInstant(undefined)).toBeNull();
    expect(parseInstant('  ')).toBeNull();
    expect(parseInstant('not a date')).toBeNull();
    expect(parseInstant('2026-11-01T00:00:00Z')).toBe(
      Date.parse('2026-11-01T00:00:00Z'),
    );
  });

  it('fails closed when the verifier returns an unrecognised verdict or throws', () => {
    const envelope = {} as never;
    expect(
      runSignatureVerifier((() => ({ valid: 'maybe' })) as never, envelope),
    ).toEqual({
      valid: false,
      reason: 'VERIFIER_ERROR',
    });
    expect(runSignatureVerifier((() => null) as never, envelope)).toEqual({
      valid: false,
      reason: 'VERIFIER_ERROR',
    });
    expect(
      runSignatureVerifier(
        (() => {
          throw new Error('boom');
        }) as never,
        envelope,
      ),
    ).toEqual({ valid: false, reason: 'VERIFIER_ERROR' });
  });

  it('rejects non-object envelopes and artifacts', () => {
    for (const v of [null, undefined, 'x', 7]) {
      expect(isWellFormedEnvelope(v)).toBe(false);
      expect(isWellFormedArtifact(v)).toBe(false);
    }
  });
});
