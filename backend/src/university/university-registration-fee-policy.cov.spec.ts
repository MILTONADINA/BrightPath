import {
  planFeeObligations,
  UnboundTertiaryRegistrationFeePolicy,
  type TertiaryFeeRequirement,
} from './university-registration-fee-policy';

const bound = (requirements: TertiaryFeeRequirement[]) => ({
  bound: true as const,
  policyKey: 'pk',
  policyVersion: 2,
  requirements,
});
const req = (
  offeringId: string,
  amount = '10',
  currency = 'KES',
): TertiaryFeeRequirement => ({ offeringId, amount, currency });

describe('planFeeObligations refusals', () => {
  it('refuses a requirement for an offering that was not requested', () => {
    expect(planFeeObligations(bound([req('x')]), ['a'], ['a'])).toEqual({
      ok: false,
      refusal: 'fee_requirement_unknown_offering',
    });
  });
  it('refuses a duplicated requirement', () => {
    expect(
      planFeeObligations(bound([req('a'), req('a')]), ['a'], ['a']),
    ).toEqual({ ok: false, refusal: 'fee_requirement_duplicate' });
  });
  it('refuses a malformed currency', () => {
    for (const c of ['kes', 'KE', 'KESS', '']) {
      expect(
        planFeeObligations(bound([req('a', '10', c)]), ['a'], ['a']),
      ).toEqual({ ok: false, refusal: 'fee_currency_invalid' });
    }
  });
  it('refuses malformed, zero and over-precise amounts', () => {
    for (const a of ['abc', '-1', '1.2345', '0', '0.000']) {
      expect(planFeeObligations(bound([req('a', a)]), ['a'], ['a'])).toEqual({
        ok: false,
        refusal: 'fee_amount_invalid',
      });
    }
  });
  it('refuses mixed currencies among committed obligations', () => {
    expect(
      planFeeObligations(
        bound([req('a', '1', 'KES'), req('b', '1', 'USD')]),
        ['a', 'b'],
        ['a', 'b'],
      ),
    ).toEqual({
      ok: false,
      refusal: 'fee_currency_mixed',
    });
  });
});

describe('planFeeObligations plans', () => {
  it('records sorted obligations only for committed offerings', () => {
    const plan = planFeeObligations(
      bound([req('b', '2.50'), req('a', '1'), req('c', '9')]),
      ['a', 'b', 'c'],
      ['b', 'a'],
    );
    expect(plan).toEqual({
      ok: true,
      decision: 'obligation_recorded',
      policyKey: 'pk',
      policyVersion: 2,
      obligations: [
        { offeringId: 'a', amount: '1', currency: 'KES' },
        { offeringId: 'b', amount: '2.5', currency: 'KES' },
      ],
    });
  });
  it('is not required when nothing requiring a fee is committed, and unbound without a policy', async () => {
    expect(planFeeObligations(bound([req('a')]), ['a'], [])).toMatchObject({
      ok: true,
      decision: 'not_required',
      obligations: [],
    });
    expect(planFeeObligations({ bound: false }, ['a'], ['a'])).toMatchObject({
      ok: true,
      decision: 'no_approved_fee_policy',
      policyKey: null,
    });
    expect(await new UnboundTertiaryRegistrationFeePolicy().resolve()).toEqual({
      bound: false,
    });
  });
});
