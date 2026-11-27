import { parseSecurityProfileParameters } from './security-profile.helper';
import { SECURITY_PARAMETER_KEYS } from './security-profile.helper';

describe('parseSecurityProfileParameters coverage gaps', () => {
  const key = SECURITY_PARAMETER_KEYS[0];
  const parse = (entries: unknown, features: unknown = []) =>
    parseSecurityProfileParameters({
      entries,
      required_provider_features: features,
    });

  it('rejects a non-object entry', () => {
    expect(parse({ [key]: 5 })).toEqual({
      ok: false,
      errors: [`entry_not_object:${key}`],
    });
  });
  it('rejects allowed lists with non-scalar members', () => {
    expect(parse({ [key]: { allowed: [{}] } })).toEqual({
      ok: false,
      errors: [`entry_allowed_invalid:${key}`],
    });
  });
  it('rejects non-object entries and non-string provider features', () => {
    expect(parse('x', [1])).toEqual({
      ok: false,
      errors: ['entries_not_object', 'required_provider_features_invalid'],
    });
    expect(parse({}, 'nope')).toEqual({
      ok: false,
      errors: ['required_provider_features_invalid'],
    });
  });
});
