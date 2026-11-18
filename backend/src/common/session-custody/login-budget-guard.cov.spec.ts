import { submittedIdentifier } from './login-budget-guard.helper';

describe('submittedIdentifier coverage gaps', () => {
  it('returns null for non-object and array bodies', () => {
    expect(submittedIdentifier(null)).toBeNull();
    expect(submittedIdentifier('a@b.test')).toBeNull();
    expect(submittedIdentifier(['a@b.test'])).toBeNull();
  });

  it('skips non-string identifier fields and returns null when none usable', () => {
    expect(submittedIdentifier({ email: 5, username: {} })).toBeNull();
    expect(submittedIdentifier({ email: '   ' })).toBeNull();
  });
});
