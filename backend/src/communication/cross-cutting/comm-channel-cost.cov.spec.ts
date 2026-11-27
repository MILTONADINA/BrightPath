import {
  minorUnitExponent,
  parseProviderCost,
  toExactMinorUnits,
} from './comm-channel-cost.helper';

describe('comm channel cost edge cases', () => {
  afterEach(() => jest.restoreAllMocks());

  it('returns null when the currency formatter throws', () => {
    jest.spyOn(Intl, 'NumberFormat').mockImplementation(() => {
      throw new RangeError('bad currency');
    });
    expect(minorUnitExponent('KES')).toBeNull();
  });

  it('rejects malformed currency codes and inexact or non-numeric amounts', () => {
    expect(minorUnitExponent('kes')).toBeNull();
    expect(toExactMinorUnits('0.805', 'KES')).toBeNull();
    expect(toExactMinorUnits('abc', 'KES')).toBeNull();
    expect(toExactMinorUnits('0.80', 'KES')?.minor.toString()).toBe('80');
  });

  it('parses either order and refuses reports without a currency token', () => {
    expect(parseProviderCost('KES 0.80')?.currency).toBe('KES');
    expect(parseProviderCost('0.80 KES')?.minor.toString()).toBe('80');
    expect(parseProviderCost('1 2')).toBeNull();
    expect(parseProviderCost('KES')).toBeNull();
    expect(parseProviderCost(undefined)).toBeNull();
  });
});
