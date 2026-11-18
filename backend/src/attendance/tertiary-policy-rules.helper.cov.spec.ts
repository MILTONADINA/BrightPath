import { parseExceptionPolicy, parseNoticePolicy } from './tertiary-policy-rules.helper';

const row = (rule: unknown) => ({ id: 'rule-1', version_no: 1, rule });

describe('tertiary policy rule parsers', () => {
  it('rejects a notice policy missing a required list', () => {
    expect(parseNoticePolicy(row({
      channels: ['IN_APP'],
      authenticated_channels: ['IN_APP'],
      wording_keys: ['k'],
      locales: ['en'],
    }))).toBeNull();
  });

  it('rejects an exception policy whose bounds are not positive integers', () => {
    expect(parseExceptionPolicy(row({ minimum_evidence_items: 0, max_validity_days: 1 }))).toBeNull();
    expect(parseExceptionPolicy(row({ minimum_evidence_items: 1.5, max_validity_days: 1 }))).toBeNull();
    expect(parseExceptionPolicy(row({ minimum_evidence_items: 1, max_validity_days: '2' }))).toBeNull();
  });

  it('accepts a positive integer exception policy', () => {
    expect(parseExceptionPolicy(row({ minimum_evidence_items: 1, max_validity_days: 30 }))).toEqual({
      policyVersionId: 'rule-1',
      minimumEvidenceItems: 1,
      maxValidityDays: 30,
    });
  });
});
