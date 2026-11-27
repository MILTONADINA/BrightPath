import {
  materialSourceRules,
  sameContentPolicy,
  validateContentPolicyInput,
} from './lms-content-policy-input.helper';

const ok = {
  categories: ['notes'],
  locales: ['sw'],
  description_min_chars: 1,
  description_max_chars: 20,
  review_separation_required: true,
};

describe('content policy input', () => {
  it('normalizes a valid policy and refuses bad categories, locales, and bounds', () => {
    const good = validateContentPolicyInput(ok);
    expect(good.ok).toBe(true);
    expect(validateContentPolicyInput({ ...ok, categories: [] }).ok).toBe(
      false,
    );
    expect(validateContentPolicyInput({ ...ok, categories: ['<b>'] }).ok).toBe(
      false,
    );
    expect(validateContentPolicyInput({ ...ok, locales: [] }).ok).toBe(false);
    expect(
      validateContentPolicyInput({ ...ok, locales: ['sw', 'SW'] }).ok,
    ).toBe(false);
    expect(
      validateContentPolicyInput({ ...ok, locales: ['not a tag'] }).ok,
    ).toBe(false);
    expect(
      validateContentPolicyInput({ ...ok, description_min_chars: 1.5 }).ok,
    ).toBe(false);
    expect(
      validateContentPolicyInput({ ...ok, description_min_chars: 30 }).ok,
    ).toBe(false);
    expect(
      validateContentPolicyInput({
        ...ok,
        review_separation_required: 'yes' as never,
      }).ok,
    ).toBe(false);
  });

  it('compares a stored row to the normalized value', () => {
    const value = { ...ok, categories: ['notes'], locales: ['sw'] };
    expect(sameContentPolicy(ok, value)).toBe(true);
    expect(sameContentPolicy({ ...ok, locales: ['en'] }, value)).toBe(false);
    expect(materialSourceRules().length).toBeGreaterThan(0);
  });
});
