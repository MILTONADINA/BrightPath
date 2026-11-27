import {
  evaluateActivationApplicability,
  evaluateThankYouDispatch,
  GLOBAL_AC_CELLS,
  parseApplicabilityCell,
} from './graph-institution-model-policy-helper';

describe('institution model policy coverage gaps', () => {
  it('treats an unrecognised register cell as pending', () => {
    expect(parseApplicabilityCell('maybe later')).toEqual({ kind: 'pending' });
    expect(parseApplicabilityCell('N/A')).toEqual({
      kind: 'na',
      decisionReceiptRef: null,
    });
    expect(parseApplicabilityCell('N/A:rcpt-1')).toEqual({
      kind: 'na',
      decisionReceiptRef: 'rcpt-1',
    });
  });

  it('blocks APPLIES cells without evidence and N/A cells without a decision receipt', () => {
    const [a, b, c] = GLOBAL_AC_CELLS;
    const v = evaluateActivationApplicability({
      [a]: 'APPLIES',
      [b]: 'N/A',
      [c]: 'N/A:rcpt-1',
    });
    expect(v.activatable).toBe(false);
    expect(v.blockers).toEqual(
      expect.arrayContaining([
        { cell: a, reason: 'APPLIES_WITHOUT_EVIDENCE' },
        { cell: b, reason: 'NA_WITHOUT_DECISION_RECEIPT' },
      ]),
    );
    expect(v.blockers.some((x) => x.cell === c)).toBe(false);
  });

  it('refuses a thank-you dispatch when the purpose or channel is disabled', () => {
    const verdict = evaluateThankYouDispatch({
      consentGranted: true,
      consentPurposeId: 'p',
      queuedPurposeId: 'p',
      consentChannel: 'sms',
      queuedChannel: 'sms',
      queuedRecipientId: 'r',
      currentRecipientId: 'r',
      purposeEnabled: false,
      channelEnabled: true,
      bodyFields: [],
    } as never);
    expect(verdict).toEqual({
      allowed: false,
      refusal: 'purpose_or_channel_disabled',
    });
  });
});
