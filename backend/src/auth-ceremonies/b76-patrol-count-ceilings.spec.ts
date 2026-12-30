import { APPROVED_ENV } from './auth-ceremonies.fixtures.spec-helper';
import { loadCeremonyConfig } from './ceremony-lifetimes.config';

/** SEC-083 sibling, already tracked as SEC-105; not a new ledger identity. */
describe('B76 patrol: native ceremony count ceilings', () => {
  it('retains the approved native ceremony configuration as a positive control', () => {
    const result = loadCeremonyConfig(APPROVED_ENV);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error('approved fixture must be valid');
    expect(result.config).toMatchObject({
      issuanceLimit: 3,
      claimAttempts: 3,
      verificationLimit: 3,
    });
  });

  it.each([
    'AUTH_CEREMONY_ISSUANCE_LIMIT',
    'AUTH_CEREMONY_CLAIM_ATTEMPTS',
    'AUTH_CEREMONY_VERIFICATION_LIMIT',
  ])('refuses the duration-sized count supplied as %s', (name) => {
    const result = loadCeremonyConfig({ ...APPROVED_ENV, [name]: '2592000' });
    console.log(`B76_COUNT_PROBE variable=${name} accepted=${result.ok}`);
    // Fail without serializing even the synthetic fixture's keyed material.
    expect(result.ok).toBe(false);
    expect(result).toEqual({ ok: false, invalid: [name] });
  });

  it.each([
    ['AUTH_CEREMONY_ISSUANCE_LIMIT', 'issuanceLimit', 3],
    ['AUTH_CEREMONY_CLAIM_ATTEMPTS', 'claimAttempts', 3],
    ['AUTH_CEREMONY_VERIFICATION_LIMIT', 'verificationLimit', 5],
  ] as const)(
    'enforces the exact ceiling for %s without clamping',
    (name, field, max) => {
      for (const accepted of [1, max]) {
        const result = loadCeremonyConfig({
          ...APPROVED_ENV,
          [name]: String(accepted),
        });
        expect(result.ok).toBe(true);
        if (!result.ok) throw new Error('in-range configuration refused');
        expect(result.config[field]).toBe(accepted);
      }
      for (const refused of [max + 1, 2592000]) {
        const result = loadCeremonyConfig({
          ...APPROVED_ENV,
          [name]: String(refused),
        });
        expect(result.ok).toBe(false);
        expect(result).toEqual({
          ok: false,
          invalid: [name],
        });
      }
      expect(
        loadCeremonyConfig({
          ...APPROVED_ENV,
          [name]: String(max + 1),
          AUTH_RECOVERY_LINK_TTL_SECONDS: undefined,
        }),
      ).toEqual({
        ok: false,
        invalid: ['AUTH_RECOVERY_LINK_TTL_SECONDS', name],
      });
    },
  );
});
