import { BadRequestException } from '@nestjs/common';
import { CountryCodePipe, OpaqueRouteIdPipe } from './route-id.pipe';

describe('SEC-049 documented non-UUID identifier formats', () => {
  const country = new CountryCodePipe();
  const opaque = new OpaqueRouteIdPipe();
  it.each(['KE', 'ZA', 'NG'])(
    'preserves country code %s literally',
    (value) => {
      expect(country.transform(value)).toBe(value);
    },
  );
  it.each([
    '',
    'K',
    'KEN',
    'ke',
    '%00',
    '1A',
    null,
    undefined,
    ['KE'],
    { id: 'KE' },
  ])('rejects a malformed country lookup %j', (value) => {
    expect(() => country.transform(value)).toThrow(BadRequestException);
  });
  it.each([
    'ws_CO_17082026_CHECKOUT_ID',
    'license-2026',
    'école-مدرسة',
    'x'.repeat(255),
  ])('preserves a bounded opaque key literally', (value) => {
    expect(opaque.transform(value)).toBe(value);
  });
  it.each([
    '',
    'x'.repeat(256),
    String.fromCharCode(0),
    'reference\n',
    String.fromCharCode(127),
    String.fromCharCode(159),
    null,
    undefined,
    ['x'],
    { id: 'x' },
  ])('rejects a malformed opaque key %j', (value) => {
    expect(() => opaque.transform(value)).toThrow(BadRequestException);
  });
});
