import {
  checkOneActivePerPurpose,
  formatEnvelope,
  KEY_PURPOSES,
  parseEnvelope,
  type KeyVersionView,
} from './graph-security-keys-supply-chain-policy-helper';

const version = (state: KeyVersionView['state']): KeyVersionView => ({
  purpose: KEY_PURPOSES[0],
  key_id: `k-${state}`,
  state,
  created_at: new Date(0),
  rotated_at: null,
  retire_after: null,
});

describe('keys supply chain policy coverage gaps', () => {
  it('fails a keyring with no ACTIVE or two ACTIVE versions for a purpose', () => {
    const noActive = checkOneActivePerPurpose([version('DECRYPT_ONLY')]);
    const twoActive = checkOneActivePerPurpose([
      version('ACTIVE'),
      version('ACTIVE'),
    ]);
    expect(noActive).toEqual(twoActive);
    expect(JSON.stringify(noActive)).toContain('ONE_ACTIVE_PER_PURPOSE');
    expect(
      JSON.stringify(
        checkOneActivePerPurpose([version('ACTIVE'), version('RETIRED')]),
      ),
    ).not.toContain('ONE_ACTIVE_PER_PURPOSE');
  });

  it('treats envelopes with an invalid key id or payload alphabet as malformed', () => {
    expect(parseEnvelope('bp1.A256GCM.bad key.abc')).toEqual({
      kind: 'MALFORMED',
    });
    expect(parseEnvelope('bp1.A256GCM.key1.not+base64url')).toEqual({
      kind: 'MALFORMED',
    });
    expect(parseEnvelope('bp1.A256GCM.key1.abc_-')).toMatchObject({
      kind: 'ENVELOPE',
      keyId: 'key1',
    });
  });

  it('refuses to format an envelope under an invalid key id', () => {
    expect(() => formatEnvelope('A256GCM', 'bad key', 'abc')).toThrow(
      'invalid key id',
    );
    expect(formatEnvelope('A256GCM', 'key1', 'abc')).toBe(
      'bp1.A256GCM.key1.abc',
    );
  });
});
