import {
  anyRangeRuleMatches,
  canonicalIpText,
  IP_WHITELIST_ENFORCEMENT,
  ipMatchesAllowlistEntry,
  isRangeRule,
  parseIpRule,
  RANGE_SCAN_BATCH,
  RangeRuleRow,
} from './misc-ip-whitelist-match.helper';

describe('parseIpRule', () => {
  it('parses a plain IPv4 host at a full prefix', () => {
    const rule = parseIpRule('203.0.113.7');
    expect(rule).not.toBeNull();
    expect(rule).toMatchObject({ family: 4, prefix: 32, text: '203.0.113.7' });
  });

  it('parses an IPv4 CIDR and masks the host bits into the canonical text', () => {
    const rule = parseIpRule('203.0.113.55/24');
    expect(rule).not.toBeNull();
    expect(rule).toMatchObject({ family: 4, prefix: 24 });
    expect(rule?.text).toBe('203.0.113.0/24');
  });

  it('canonicalises IPv6 case and zero-run compression to one form', () => {
    expect(canonicalIpText('2001:DB8:0:0:0:0:0:1')).toBe('2001:db8::1');
    expect(canonicalIpText('2001:db8::1')).toBe('2001:db8::1');
    expect(canonicalIpText('::')).toBe('::');
  });

  it('folds an IPv4-mapped IPv6 address down to IPv4', () => {
    // Node reports ::ffff:203.0.113.7 for an IPv4 peer on a dual-stack socket.
    expect(canonicalIpText('::ffff:203.0.113.7')).toBe('203.0.113.7');
    expect(canonicalIpText('::ffff:203.0.113.0/120')).toBe('203.0.113.0/24');
  });

  it('keeps a mapped-range rule in IPv6 space when it spans below /96', () => {
    const rule = parseIpRule('::ffff:203.0.113.0/64');
    expect(rule).not.toBeNull();
    expect(rule?.family).toBe(6);
  });

  const invalid: Array<[string, unknown]> = [
    ['a truncated dotted quad', '192.168.1'],
    ['an out-of-range octet', '192.168.1.256'],
    ['a leading-zero octet (octal ambiguity)', '192.168.01.1'],
    ['an over-wide IPv4 prefix', '10.0.0.0/33'],
    ['an over-wide IPv6 prefix', '2001:db8::/129'],
    ['a non-numeric prefix', '10.0.0.0/ab'],
    ['a hostname', 'office.example.com'],
    ['a double "::" elision', '1:::2'],
    ['an IPv6 with too few groups and no elision', '2001:db8:1:2:3:4:5'],
    ['an empty string', ''],
    ['a non-string', 42],
    ['a value past the column bound', '2'.repeat(65)],
  ];

  it.each(invalid)('rejects %s', (_label, value) => {
    expect(parseIpRule(value)).toBeNull();
  });

  it('trims surrounding whitespace before parsing', () => {
    expect(canonicalIpText('  203.0.113.7  ')).toBe('203.0.113.7');
  });
});

describe('ipMatchesAllowlistEntry', () => {
  it('matches an address inside a stored IPv4 CIDR range', () => {
    expect(ipMatchesAllowlistEntry('203.0.113.7', '203.0.113.0/24')).toBe(true);
    expect(ipMatchesAllowlistEntry('203.0.113.255', '203.0.113.0/24')).toBe(
      true,
    );
  });

  it('does NOT match an address outside the stored range', () => {
    expect(ipMatchesAllowlistEntry('203.0.114.7', '203.0.113.0/24')).toBe(
      false,
    );
    expect(ipMatchesAllowlistEntry('203.0.112.255', '203.0.113.0/24')).toBe(
      false,
    );
  });

  it('matches an exact host entry and rejects a different host', () => {
    expect(ipMatchesAllowlistEntry('198.51.100.9', '198.51.100.9')).toBe(true);
    expect(ipMatchesAllowlistEntry('198.51.100.8', '198.51.100.9')).toBe(false);
  });

  it('matches an IPv6 range and respects its boundary', () => {
    expect(ipMatchesAllowlistEntry('2001:db8::5', '2001:db8::/32')).toBe(true);
    expect(ipMatchesAllowlistEntry('2001:db9::5', '2001:db8::/32')).toBe(false);
  });

  it('matches an IPv4 peer reported in mapped form against an IPv4 rule', () => {
    expect(
      ipMatchesAllowlistEntry('::ffff:203.0.113.7', '203.0.113.0/24'),
    ).toBe(true);
  });

  it('does not match across address families', () => {
    expect(ipMatchesAllowlistEntry('2001:db8::1', '0.0.0.0/0')).toBe(false);
    expect(ipMatchesAllowlistEntry('203.0.113.7', '::/0')).toBe(false);
  });

  it('fails closed on either side being unparseable', () => {
    expect(ipMatchesAllowlistEntry('nonsense', '203.0.113.0/24')).toBe(false);
    expect(ipMatchesAllowlistEntry('203.0.113.7', 'nonsense')).toBe(false);
    expect(ipMatchesAllowlistEntry('203.0.113.7', '203.0.113.0/99')).toBe(
      false,
    );
  });

  it('refuses to widen the question: the queried value must be one host', () => {
    // Asking "is 203.0.113.0/24 allowlisted" against a /32 entry must not pass.
    expect(ipMatchesAllowlistEntry('203.0.113.0/24', '203.0.113.7')).toBe(
      false,
    );
  });

  it('treats a /0 rule as covering its whole family', () => {
    expect(ipMatchesAllowlistEntry('203.0.113.7', '0.0.0.0/0')).toBe(true);
    expect(ipMatchesAllowlistEntry('2001:db8::1', '::/0')).toBe(true);
  });
});

describe('isRangeRule', () => {
  it('distinguishes a range from a host', () => {
    expect(isRangeRule('203.0.113.0/24')).toBe(true);
    expect(isRangeRule('203.0.113.7')).toBe(false);
  });
});

describe('anyRangeRuleMatches', () => {
  const page = (rows: RangeRuleRow[]) => jest.fn().mockResolvedValue(rows);

  it('finds a match on the first page and stops reading', async () => {
    const fetchPage = page([
      { id: 'rule-a', ip_address: '198.18.0.0/24' },
      { id: 'rule-b', ip_address: '203.0.113.0/24' },
    ]);
    await expect(anyRangeRuleMatches('203.0.113.7', fetchPage)).resolves.toBe(
      true,
    );
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('returns false when no stored range covers the address', async () => {
    const fetchPage = page([{ id: 'rule-a', ip_address: '198.18.0.0/24' }]);
    await expect(anyRangeRuleMatches('203.0.113.7', fetchPage)).resolves.toBe(
      false,
    );
  });

  it('EXHAUSTS the scan rather than capping it at one page', async () => {
    // A full page must not be reported as the whole allowlist: the matching
    // rule here sits on page 2, past RANGE_SCAN_BATCH.
    const first: RangeRuleRow[] = Array.from(
      { length: RANGE_SCAN_BATCH },
      (_, i) => ({
        id: `filler-${i}`,
        ip_address: `198.18.${i % 200}.0/32`,
      }),
    );
    const fetchPage = jest
      .fn()
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce([
        { id: 'rule-late', ip_address: '203.0.113.0/24' },
      ]);

    await expect(anyRangeRuleMatches('203.0.113.7', fetchPage)).resolves.toBe(
      true,
    );
    expect(fetchPage).toHaveBeenCalledTimes(2);
    // Page 2 is fetched from the last id of page 1, not from the start.
    expect(fetchPage.mock.calls[0][0]).toBeUndefined();
    expect(fetchPage.mock.calls[1][0]).toBe(`filler-${RANGE_SCAN_BATCH - 1}`);
  });

  it('tolerates a driver returning nothing and terminates', async () => {
    const fetchPage = jest.fn().mockResolvedValue(undefined);
    await expect(anyRangeRuleMatches('203.0.113.7', fetchPage)).resolves.toBe(
      false,
    );
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it('short-circuits without any query when the queried IP is invalid', async () => {
    const fetchPage = page([{ id: 'rule-a', ip_address: '203.0.113.0/24' }]);
    await expect(anyRangeRuleMatches('nonsense', fetchPage)).resolves.toBe(
      false,
    );
    expect(fetchPage).not.toHaveBeenCalled();
  });
});

describe('IP_WHITELIST_ENFORCEMENT', () => {
  it('states that no request guard consults the allowlist', () => {
    expect(IP_WHITELIST_ENFORCEMENT.enforced_on_requests).toBe(false);
    expect(IP_WHITELIST_ENFORCEMENT.notes.length).toBeGreaterThan(0);
    expect(IP_WHITELIST_ENFORCEMENT.notes.join(' ')).toContain('advisory');
  });
});
