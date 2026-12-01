import {
  isNonPublicAddress,
  vetDestinationUrl,
} from './graph-provider-webhook-delivery-policy-helper';

describe('isNonPublicAddress: IPv4 ranges beyond the SSRF guard set', () => {
  it.each([
    ['100.64.0.1', 'shared address space (100.64/10)'],
    ['100.127.255.254', 'shared address space upper bound'],
    ['192.0.0.8', '192.0.0.0/24 special-purpose'],
    ['192.0.1.5', '192.0.0.0/24 outside the guard set'],
    ['198.18.0.1', 'benchmarking (198.18/15)'],
    ['198.19.0.1', 'benchmarking upper half'],
    ['198.51.1.1', 'TEST-NET-2 neighbour outside the guard set'],
    ['198.51.100.7', 'TEST-NET-2'],
    ['203.0.1.1', '203.0.0.0/16 outside the guard set'],
    ['203.0.113.9', 'TEST-NET-3'],
    ['240.0.0.1', 'reserved (224/4 and above)'],
  ])('refuses %s (%s)', (address) => {
    expect(isNonPublicAddress(address)).toBe(true);
  });

  it('admits a public unicast IPv4 destination', () => {
    expect(isNonPublicAddress('8.8.8.8')).toBe(false);
  });
});

describe('isNonPublicAddress: IPv6 ranges that can reach internals or are not unicast', () => {
  it.each([
    ['ff02::1', 'multicast'],
    ['2001:db8::1', 'documentation'],
    ['64:ff9b::808:808', 'NAT64 translation prefix'],
  ])('refuses %s (%s)', (address) => {
    expect(isNonPublicAddress(address)).toBe(true);
  });

  it('admits a public unicast IPv6 destination', () => {
    expect(isNonPublicAddress('2606:4700:4700::1111')).toBe(false);
  });

  it('fails closed for a value that is not an address at all', () => {
    expect(isNonPublicAddress('not-an-address')).toBe(true);
  });
});

describe('vetDestinationUrl: literal hosts', () => {
  it('admits an HTTPS destination on a public literal and reports the literal', () => {
    const vetted = vetDestinationUrl('https://8.8.8.8/hook');
    expect(vetted.ok).toBe(true);
    if (vetted.ok) expect(vetted.literal).toBe('8.8.8.8');
  });

  it('refuses an HTTPS destination on a non-public literal', () => {
    expect(vetDestinationUrl('https://198.51.100.7/hook')).toEqual({
      ok: false,
      reason: 'non_public_address',
    });
  });

  it('refuses an out-of-range IPv4 literal as malformed', () => {
    expect(vetDestinationUrl('https://999.1.1.1/hook')).toEqual({
      ok: false,
      reason: 'malformed',
    });
  });
});
