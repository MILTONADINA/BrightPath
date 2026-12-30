import { withinProfileSizeLimits } from './security-profile-columns.helper';
import { SECURITY_PARAMETER_KEYS } from './security-profile.helper';

const numbers = (count: number) => Array.from({ length: count }, (_, i) => i);
const names = (count: number) => numbers(count).map((i) => `f${i}`);
const setting = SECURITY_PARAMETER_KEYS[0];
const settings = (count: number) =>
  Object.fromEntries(
    numbers(count).map((i) => [`setting-${i}`, { min: 1, max: 2 }]),
  );

describe('feature 33 FR-031 request size limits', () => {
  it('has a catalogue of sixteen settings', () => {
    expect(SECURITY_PARAMETER_KEYS).toHaveLength(16);
  });

  it.each([
    ['not an object', 'x', true],
    ['no lists at all', {}, true],
    ['32 names', { required_provider_features: names(32) }, true],
    ['33 names', { required_provider_features: names(33) }, false],
    ['a name of 64', { required_provider_features: ['x'.repeat(64)] }, true],
    ['a name of 65', { required_provider_features: ['x'.repeat(65)] }, false],
    ['a name that is no text', { required_provider_features: [1] }, true],
    ['entries that are no object', { entries: 'x' }, true],
    ['a rule that is no object', { entries: { [setting]: 1 } }, true],
    ['as many rules as settings', { entries: settings(16) }, true],
    ['one rule too many', { entries: settings(17) }, false],
    ['32 values', { entries: { [setting]: { allowed: numbers(32) } } }, true],
    ['33 values', { entries: { [setting]: { allowed: numbers(33) } } }, false],
  ])('answers %s', (_name, raw, within) => {
    expect(withinProfileSizeLimits(raw)).toBe(within);
  });
});
