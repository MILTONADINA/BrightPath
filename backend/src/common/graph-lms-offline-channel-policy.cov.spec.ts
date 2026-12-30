import {
  channelRefusal,
  smsPayloadLeaks,
  SMS_ASSIGNMENT_NOTICE_PAYLOAD,
} from './graph-lms-offline-channel-policy-helper';

const profile = {
  channelProviders: { sms_assignment_notice: 'sms-co', ussd_grades: 'ussd-co' },
} as never;
const grant = (over: Record<string, unknown> = {}) =>
  ({
    channel: 'sms_assignment_notice',
    revoked: false,
    identityBindingRef: 'bind-1',
    providerRef: 'sms-co',
    consentRef: 'consent-1',
    disclosureClass: null,
    ...over,
  }) as never;

describe('LMS offline channel policy coverage gaps', () => {
  it('refuses a grant issued for a different provider than the profile names', () => {
    expect(
      channelRefusal(
        'sms_assignment_notice',
        profile,
        grant({ providerRef: 'other' }),
      ),
    ).toBe('provider_mismatch');
    expect(
      channelRefusal('sms_assignment_notice', profile, grant()),
    ).toBeNull();
  });

  it('treats non-object payloads, extra keys and foreign templates as leaks', () => {
    expect(smsPayloadLeaks(null)).toBe(true);
    expect(smsPayloadLeaks('text')).toBe(true);
    expect(
      smsPayloadLeaks({
        templateKey: SMS_ASSIGNMENT_NOTICE_PAYLOAD.templateKey,
        variables: {},
        score: 9,
      }),
    ).toBe(true);
    expect(smsPayloadLeaks({ templateKey: 'other', variables: {} })).toBe(true);
    expect(
      smsPayloadLeaks({
        templateKey: SMS_ASSIGNMENT_NOTICE_PAYLOAD.templateKey,
        variables: { a: 1 },
      }),
    ).toBe(true);
    expect(smsPayloadLeaks({ ...SMS_ASSIGNMENT_NOTICE_PAYLOAD })).toBe(false);
  });
});
