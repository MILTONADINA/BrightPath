/**
 * ADR-007 Amendment 4 ruling R1: the step-up DTO carries the idempotency key
 * and evidence digest of the one control operation a PLATFORM_RELEASE_CONTROL
 * step-up authorizes. Required for that purpose, well-formed always.
 */
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { WebCeremonyElevateDto } from './web-ceremony-mfa.dto';

const KEY = `sha256:${'a'.repeat(64)}`;
const DIGEST = `sha256:${'b'.repeat(64)}`;
const base = {
  password: 'pw',
  factor_ref: '11111111-1111-4111-8111-111111111111',
  code: '123456',
};
const errors = (body: Record<string, unknown>) =>
  validateSync(plainToInstance(WebCeremonyElevateDto, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  }).map((e) => e.property);

describe('WebCeremonyElevateDto release-control binding (ruling R1)', () => {
  it('accepts a release-control step-up with both bound values', () => {
    expect(
      errors({
        ...base,
        purpose: 'PLATFORM_RELEASE_CONTROL',
        idempotency_key: KEY,
        evidence_digest: DIGEST,
      }),
    ).toEqual([]);
  });

  it.each([
    [{}, ['idempotency_key', 'evidence_digest']],
    [{ idempotency_key: KEY }, ['evidence_digest']],
    [{ evidence_digest: DIGEST }, ['idempotency_key']],
    [
      { idempotency_key: 'sha256:short', evidence_digest: DIGEST },
      ['idempotency_key'],
    ],
  ])(
    'a release-control step-up missing or malforming a bound value is invalid (%#)',
    (extra, bad) => {
      expect(
        errors({
          ...base,
          purpose: 'PLATFORM_RELEASE_CONTROL',
          ...extra,
        }).sort(),
      ).toEqual([...bad].sort());
    },
  );

  it('another purpose needs none, and a malformed one is still invalid', () => {
    expect(errors({ ...base, purpose: 'PLATFORM_ROLE_GRANT' })).toEqual([]);
    expect(
      errors({ ...base, purpose: 'ROLE_GRANT', idempotency_key: 'x' }),
    ).toEqual(['idempotency_key']);
  });
});
